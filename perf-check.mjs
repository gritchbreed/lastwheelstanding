import { createServer } from "vite";
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import R from "@dimforge/rapier3d-compat";
import { Group } from "three";
import assert from "node:assert/strict";

// Times depend on the computer, so they are printed and not checked.
const server = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});
const { boxPhysics } = await server.ssrLoadModule("/boxes.ts");
const { Race, boxes, obstacles, center, elevation, grade, length } =
  await server.ssrLoadModule("/race.ts");
await server.close();
await R.init();

// Break a share of all crates and bales at once, as many karts might online.
function scatter(share) {
  const world = new R.World({ x: 0, y: -13, z: 0 });
  const meshes = boxes.map(({ s, x, route, hay, level }) => {
    const g = new Group();
    g.rotation.x = -Math.atan(grade(s));
    const height = hay ? 0.475 + level * 0.95 : 0.7 + level * 1.405;
    g.position.set(
      center(s, route) + x,
      elevation(s) + height * Math.cos(g.rotation.x),
      -s + height * Math.sin(g.rotation.x),
    );
    return g;
  });
  const physics = boxPhysics(world, meshes);
  const start = meshes.map((m) => m.position.clone());
  const race = new Race();
  physics.reset(race);
  const count = Math.round(obstacles.length * share);
  for (let i = 0; i < count; i++) race.hitBox(i, 0, 28);
  const loose = [];
  world.forEachRigidBody((b) => {
    if (b.isDynamic()) loose.push(b);
  });
  let first = 0;
  const steps = 120 * 25;
  for (let i = 0; i < steps; i++) {
    const t = performance.now();
    physics.step(race);
    if (i < 240) first += (performance.now() - t) / 240;
  }
  physics.sync();
  const moved = meshes.filter((m, i) => m.position.distanceTo(start[i]) > 1);
  // Items may still run off the far end of the course.
  const lost = loose.filter((b) => {
    const p = b.translation();
    return -p.z < length + 95 && p.y < elevation(-p.z) - 0.5;
  });
  const asleep = loose.filter((b) => b.isSleeping()).length;
  assert.ok(loose.every((b) => !b.isCcdEnabled()));
  assert.ok(moved.length > loose.length * 0.5, "Broken items stay visible");
  assert.ok(lost.length <= loose.length * 0.02, "Items fell through the road");
  assert.ok(asleep > loose.length * 0.5, "Items must come to rest");
  physics.reset(race);
  assert.ok(meshes.every((m, i) => m.position.distanceTo(start[i]) < 1e-6));
  assert.ok(loose.every((b) => b.isFixed()));
  world.free();
  return {
    loose: loose.length,
    "ms per step": Number(first.toFixed(3)),
    asleep,
    lost: lost.length,
  };
}
console.table([0.25, 0.5, 1].map(scatter));

// Shaders and signs must be ready before the start.
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  await page.addInitScript(() => {
    const count = (window.count = { shaders: 0, textures: 0 });
    const proto = WebGL2RenderingContext.prototype;
    for (const [name, key] of [
      ["linkProgram", "shaders"],
      ["texImage2D", "textures"],
      ["texSubImage2D", "textures"],
    ]) {
      const original = proto[name];
      proto[name] = function (...args) {
        count[key]++;
        return original.apply(this, args);
      };
    }
    const raf = window.requestAnimationFrame.bind(window);
    let t = performance.now();
    window.requestAnimationFrame = (cb) => raf(() => cb((t += 50)));
  });
  await page.goto(pathToFileURL("LastWheelStanding.html").href);
  await page.waitForSelector("#start:enabled", { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.click("#start");
  const before = await page.evaluate(() => ({ ...window.count }));
  // Without steering the kart hits walls, crates and hay, and loses wheels.
  await page.waitForSelector("#result:visible", { timeout: 120000 });
  const after = await page.evaluate(() => ({ ...window.count }));
  const added = {
    shaders: after.shaders - before.shaders,
    textures: after.textures - before.textures,
  };
  console.log("Prepared", before, "during the race", added);
  assert.equal(added.shaders, 0, "Shaders were built during the race");
  assert.ok(added.textures <= 4, "Textures were loaded during the race");
  console.log("Performance checks passed");
} finally {
  await browser.close();
}
