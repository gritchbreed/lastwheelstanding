import assert from "node:assert/strict";
import { Race, dynamics, standard } from "./race.ts";

function sample(changes = {}) {
  const spec = { ...standard, ...changes };
  const brake = new Race(spec);
  brake.v = 22;
  for (let i = 0; i < 600 && brake.v > 0; i++) brake.step(1 / 120, 0, true);
  assert.equal(brake.v, 0);
  const turn = new Race(spec);
  turn.v = 22;
  const bend = new Race(spec);
  bend.s = 120;
  bend.v = 29;
  for (let i = 0; i < 40; i++) bend.step(1 / 120, 0, false);
  for (let i = 0; i < 45; i++) turn.step(1 / 120, 1, false);
  const jump = new Race(spec);
  jump.s = 160;
  jump.x = -3;
  jump.v = 26;
  for (let i = 0; i < 240 && !jump.rebound; i++)
    jump.step(1 / 120, jump.air ? 1 : 0, false);
  assert.ok(jump.rebound);
  for (let i = 0; i < 10; i++) jump.step(1 / 120, 0, false);
  return {
    distance: brake.s,
    worn: 100 - brake.brake,
    speed: turn.v,
    drift: bend.x,
    x: turn.x,
    spin: turn.spin,
    bank: jump.bank,
    yaw: jump.skid,
    compression: jump.compression,
    damage: jump.lastDamage,
  };
}
const reference = sample();
const cases = {
  wheelbase: [1.8, "x"],
  track: [2.12, "bank"],
  durability: [150, "damage"],
  mass: [180, "distance"],
  length: [3.5, "yaw"],
  width: [3, "yaw"],
  drag: [140, "speed"],
  rolling: [180, "speed"],
  brakeLife: [150, "worn"],
  front: [55, "x"],
  height: [0.86, "bank"],
  diameter: [0.75, "spin"],
  tireWidth: [0.17, "drift"],
  lock: [20, "x"],
  braking: [120, "distance"],
  spring: [70, "compression"],
  damping: [80, "compression"],
};
for (const key of Object.keys(standard)) {
  const [value, metric] = cases[key];
  const result = sample({ [key]: value })[metric];
  console.log(key, metric, reference[metric].toFixed(4), result.toFixed(4));
  assert.ok(Math.abs(result - reference[metric]) > 1e-6, key);
}
// Values which only describe one effect must leave the others alone.
{
  const same = (changes, metrics) => {
    const result = sample(changes);
    for (const m of metrics)
      assert.ok(Math.abs(result[m] - reference[m]) < 1e-9, m);
  };
  same({ width: 3 }, ["speed", "distance", "worn"]);
  same({ brakeLife: 150 }, ["speed", "distance", "drift"]);
}
// Lower and wider karts grip better. Higher and narrower ones grip worse.
const grip = (changes) => dynamics({ ...standard, ...changes }).grip;
assert.equal(grip({}), 1);
assert.ok(grip({ tireWidth: 0.15 }) < 0.7 && grip({ tireWidth: 0.32 }) > 1.25);
assert.ok(grip({ height: 0.5 }) > 1 && grip({ height: 0.8 }) < 1);
assert.ok(grip({ track: 2.8 }) > 1 && grip({ track: 2.1 }) < 1);
// Heavy karts are faster on a long steep slope, but grip slightly less.
const coast = (mass) => {
  const r = new Race({ ...standard, mass });
  r.s = 1660;
  r.v = 40;
  for (let i = 0; i < 120; i++) r.step(1 / 120, 0, false);
  return r.v;
};
assert.ok(coast(200) > coast(140) && coast(140) > coast(90));
assert.ok(grip({ mass: 200 }) < 1 && grip({ mass: 200 }) > 0.95);
assert.ok(grip({ mass: 90 }) > 1);
console.log("Separate effects passed");
