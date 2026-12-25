import { createServer } from "vite";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";

const server = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});
const { boxPhysics } = await server.ssrLoadModule("/boxes.ts");
const {
  Race,
  banks,
  bankAt,
  center,
  crossSlope,
  driveCPU,
  elevation,
  fork,
  grade,
  length,
  obstacles,
  outside,
  ramps,
  reach,
  rise,
  surface,
  turns,
} = await server.ssrLoadModule("/race.ts");
await server.close();

// Banks stay clear of ramps, the fork and other bends. Crates only stand on
// the level inside, because they are placed without any tilt.
for (const t of banks) {
  assert.ok(turns.every((u) => u === t || Math.abs(u - t) > 44 + reach(u)));
  assert.ok(ramps.every((r) => r <= t - 44 || r - 9 >= t + 44));
  assert.ok(t + 44 < fork.start || t - 44 > fork.end);
  assert.ok(rise(t, 5 * outside(t)) > 2 && rise(t, -5 * outside(t)) === 0);
}
for (const [s, x] of obstacles)
  assert.ok(Math.abs(rise(s, x)) < 0.02, `Obstacle on a bank at ${s} m`);
// The height never jumps, neither along the road nor across it.
for (let s = 0; s < length; s++)
  for (let x = -18; x <= 18; x++) {
    assert.ok(Math.abs(rise(s + 1, x) - rise(s, x)) < 0.3);
    assert.ok(Math.abs(crossSlope(s, x)) < 1);
  }

// Hold one line without brakes and count wall contacts.
function pass(t, line, speed, assist = true) {
  const r = new Race();
  r.assist = assist;
  // Ignore the crates to compare only the line.
  obstacles.forEach((_, i) => r.hits.add(i));
  r.s = t - 46;
  r.v = speed;
  r.x = line * outside(t);
  let crashes = 0,
    widest = -9;
  r.event = (m) => {
    if (/CRASH|ROLL/.test(m)) crashes++;
  };
  while (r.s < t + 42) {
    const steer = (line * outside(t) - r.x) * 0.52 - r.vx * 0.15;
    r.step(1 / 120, Math.max(-1, Math.min(1, steer)), false);
    widest = Math.max(widest, r.x * outside(t));
  }
  return { crashes, drift: widest - line, v: r.v };
}
const table = [];
for (const t of banks) {
  for (const speed of [26, 32, 38])
    for (const line of [2, 3, 4])
      assert.equal(pass(t, line, speed).crashes, 0, `Bank at ${t} m`);
  // The slope alone is enough to get around without the steering assist.
  for (const line of [2, 4]) assert.equal(pass(t, line, 38, false).crashes, 0);
  // The raised line holds a fast kart better than the level inside.
  const low = pass(t, -4, 38),
    high = pass(t, 3, 38);
  assert.ok(low.drift > high.drift + 1);
  // Without brakes, the level inside must not be a way through.
  assert.ok(low.crashes > 0, `Inside of the bank at ${t} m is too easy`);
  table.push({
    bank: t,
    lowDrift: low.drift.toFixed(1),
    highDrift: high.drift.toFixed(1),
    kmh: Math.round(high.v * 3.6),
  });
}
console.table(table);
// The same speed must still fail in a tight bend.
{
  const r = new Race();
  r.s = 1970 - 40;
  r.v = 38;
  let crashes = 0;
  r.event = (m) => {
    if (/CRASH|ROLL/.test(m)) crashes++;
  };
  while (r.s < 1990)
    r.step(1 / 120, Math.max(-1, Math.min(1, -r.x * 0.52)), false);
  assert.ok(crashes > 0);
}
// On level road, only the assist follows a bend by itself.
{
  const drift = [true, false].map((assist) => {
    const r = new Race();
    r.assist = assist;
    r.s = 690 - 16;
    r.v = 14;
    while (r.s < 690) r.step(1 / 120, 0, false);
    return Math.abs(r.x);
  });
  assert.ok(drift[1] > drift[0] * 1.5, "Assist has no effect: " + drift);
}
// No opponent brakes for a bank or hits its edge.
for (const level of ["Easy", "Normal", "Hard"]) {
  const cpu = new Race(),
    nobody = new Race();
  nobody.s = -999;
  cpu.event = (m) =>
    assert.ok(
      bankAt(cpu.s) === undefined || !/CRASH|ROLL/.test(m),
      `${level}: ${m} at ${cpu.s}`,
    );
  while (!cpu.result && cpu.time < 160) driveCPU(cpu, nobody, level);
  assert.ok(cpu.result);
}

// Loose items rest on the same surface that is drawn.
await R.init();
{
  const world = new R.World({ x: 0, y: -13, z: 0 });
  boxPhysics(world, []);
  world.step();
  let worst = 0;
  for (let s = 2; s < length; s += 1.5)
    for (const x of [-12, -7, -4, -1, 2, 5, 7, 12]) {
      if (s > fork.start && s < fork.end) continue;
      const wx = center(s) + x;
      const hit = world.castRay(
        new R.Ray(
          { x: wx, y: elevation(s) + 50, z: -s },
          { x: 0, y: -1, z: 0 },
        ),
        200,
        true,
      );
      assert.ok(hit, `Hole in the road at ${s}, ${x}`);
      const y = elevation(s) + 50 - hit.timeOfImpact;
      worst = Math.max(worst, Math.abs(y - surface(s, wx)));
    }
  assert.ok(worst < 0.12, "Collision surface differs by " + worst);
  console.log("Largest collision surface error", worst.toFixed(3), "m");
}
console.log("Banks passed");
