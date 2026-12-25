import { createServer } from "vite";
import R from "@dimforge/rapier3d-compat";
import { Group } from "three";
import assert from "node:assert/strict";
const server = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});
const { boxPhysics } = await server.ssrLoadModule("/boxes.ts");
const { Race, center, elevation, grade, boxes, driveCPU } =
  await server.ssrLoadModule("/race.ts");
await server.close();
await R.init();
for (const kind of ["tire", "box", "high", "cpu"]) {
  const world = new R.World({ x: 0, y: -13, z: 0 });
  const g = new Group();
  g.position.set(1, elevation(6) + 0.7, -6);
  const tire = kind === "tire" || kind === "cpu";
  const physics = boxPhysics(world, tire ? [] : [g]);
  const a = new Race(),
    b = new Race();
  // Both stand at the 0 m mark, just before the loose item.
  a.s = b.s = 0;
  b.x = 5;
  const driver = kind === "cpu" ? b : a,
    owner = driver === a ? b : a;
  driver.x = 0;
  owner.x = -5;
  physics.reset(a, b);
  driver.v = 34;
  let body;
  if (tire) {
    body = world.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(1.12, elevation(6) + 0.45, -6),
    );
    const c = world.createCollider(
      R.ColliderDesc.cylinder(0.12, 0.45)
        .setMass(7)
        .setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 })
        .setRestitution(0.62),
      body,
    );
    physics.registerTire(c, owner);
  } else {
    owner.hitBox(0, 0, 15);
    world.forEachRigidBody((r) => {
      if (r.isDynamic()) body = r;
    });
    body.setTranslation(
      { x: 0.85, y: elevation(6) + (kind === "high" ? 1.86 : 0.72), z: -6 },
      true,
    );
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  for (let i = 0; i < 30; i++) {
    driver.s += driver.v / 120;
    driver.time += 1 / 120;
    physics.step(a, b);
  }
  assert.ok(driver.v < 34 && driver.v > 0);
  assert.equal(driver.debrisPoints, tire ? 150 : 75);
  assert.equal(owner.debrisPoints, 0);
  assert.ok(driver.lastDamage > 0 && driver.lastDamage < (tire ? 12 : 1));
  if (kind === "high") {
    assert.equal(driver.vy, 0);
    assert.notEqual(driver.yawRate, 0);
  } else {
    assert.ok(driver.vy > 0 && driver.tiltSpeed > 0);
    assert.equal(!!driver.roll, tire);
  }
  // A second impact can move the same kart again, without another reward.
  const score = driver.debrisPoints,
    speed = driver.v;
  driver.time += 1;
  const s = driver.s + 4;
  body.setTranslation(
    { x: 1, y: elevation(s) + (tire ? 0.45 : 0.72), z: -s },
    true,
  );
  body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  for (let i = 0; i < 22; i++) {
    driver.s += driver.v / 120;
    driver.time += 1 / 120;
    physics.step(a, b);
  }
  assert.equal(driver.debrisPoints, score);
  assert.ok(driver.v < speed);
  console.log(
    kind,
    ...[
      driver.v,
      driver.vy,
      driver.roll,
      driver.tiltSpeed,
      driver.lastDamage,
      driver.debrisPoints,
    ].map((n) => n.toFixed(2)),
  );
  world.free();
}

const world = new R.World({ x: 0, y: -13, z: 0 });
const meshes = boxes.map(({ s, x, level }) => {
  const g = new Group();
  g.rotation.x = -Math.atan(grade(s));
  const h = 0.7 + level * 1.405;
  g.position.set(
    center(s) + x,
    elevation(s) + h * Math.cos(g.rotation.x),
    -s + h * Math.sin(g.rotation.x),
  );
  return g;
});
const sim = boxPhysics(world, meshes);
const a = new Race(),
  b = new Race();
a.x = -2.15;
b.x = 2.15;
b.hits = a.hits;
sim.reset(a, b);
const start = performance.now();
while (!b.result && b.time < 130) {
  driveCPU(b, a);
  sim.step(a, b);
}
assert.ok(b.result?.finished);
assert.equal(b.result.debrisPoints, b.debrisPoints);
console.log(
  "elapsed",
  performance.now() - start,
  b.debrisPoints,
  b.time,
  b.result?.total,
);
world.free();
