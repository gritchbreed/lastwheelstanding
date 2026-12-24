import assert from "node:assert/strict";
import { Race, standard } from "./race.ts";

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
  width: [3, "distance"],
  front: [55, "x"],
  height: [0.86, "bank"],
  diameter: [0.75, "spin"],
  tireWidth: [0.17, "drift"],
  grip: [75, "drift"],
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
