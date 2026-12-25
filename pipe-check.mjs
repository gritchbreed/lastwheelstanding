// Checks the closed pipe: speed decides who gets round, and falls hurt.
import assert from "node:assert/strict";
import {
  Race,
  bump,
  center,
  crossSlope,
  curl,
  driveCPU,
  length,
  obstacles,
  pipe,
  pipeAt,
  pipeHalf,
  ramps,
  standard,
  surface,
  elevation,
  turns,
  reach,
} from "./race.ts";

// Nothing else stands in the pipe, and the road through it is straight.
for (const s of [...ramps, ...obstacles.map(([s]) => s)])
  assert.ok(s < pipe.start - 4 || s > pipe.end + 4, "clear at " + s);
for (const t of turns)
  assert.ok(t + reach(t) < pipe.start || t - reach(t) > pipe.end);

// The sheet closes without a gap and joins the flat road at both ends.
const middle = (pipe.start + pipe.end) / 2;
const right = curl(middle, pipeHalf(middle, 5.6));
assert.ok(Math.abs(right.across) < 1e-9);
assert.ok(Math.abs(right.up - 2 * pipe.radius) < 1e-9);
for (const s of [pipe.start, pipe.end]) {
  assert.equal(pipeAt(s), 0);
  assert.equal(curl(s, 4).across, 4);
}
// Loose items roll on the same surface as the karts.
for (const s of [pipe.start + 5, middle, pipe.end - 5])
  for (const x of [-4, -1, 0, 2, 4]) {
    const at = curl(s, x);
    const floor = surface(s, center(s) + at.across) - elevation(s);
    assert.ok(Math.abs(floor - at.up) < 1e-6);
    assert.equal(crossSlope(s, x), 0);
  }

function ride(v, steer, spec = {}, x = 0, goal = 1, lead = 5) {
  const r = new Race({ ...standard, ...spec });
  r.s = pipe.start - 2;
  r.v = v;
  r.x = x;
  // A usual race time, so that the totals are comparable.
  r.time = 78;
  let top = 0,
    falls = 0;
  r.event = (m) => {
    if (m === "PIPE CRASH!" || m === "UPSIDE DOWN!") falls++;
  };
  while (!r.result && r.time < 108) {
    const turning =
      r.s > pipe.start + lead && r.s < pipe.end - 8 && r.loops < goal && !falls;
    r.step(1 / 120, turning ? steer : 0, false);
    for (const n of [r.s, r.x, r.v, r.vx, r.body])
      assert.ok(Number.isFinite(n));
    if (!r.falling) top = Math.max(top, Math.abs(r.pose.angle));
    assert.ok(Math.hypot(r.pose.across, 0) < 7);
  }
  assert.ok(r.result?.finished, "finished");
  assert.ok(!r.falling && Math.abs(r.x) <= r.tuning.edge);
  return {
    loops: r.loops,
    top,
    falls,
    body: r.body,
    time: r.time,
    points: r.stuntPoints,
    total: r.result.total,
  };
}
const rows = {};
for (const kmh of [60, 80, 95, 110, 125, 145, 155, 165]) {
  const left = ride(kmh / 3.6, -1),
    right = ride(kmh / 3.6, 1);
  rows[kmh + " km/h"] = {
    loops: right.loops,
    "top deg": Math.round((right.top * 180) / Math.PI),
    falls: right.falls,
    body: Math.round(right.body),
  };
  // Both directions work the same.
  assert.equal(left.loops, right.loops);
  assert.ok(Math.abs(left.body - right.body) < 0.01);
  if (kmh >= 145) {
    assert.equal(right.loops, 1);
    assert.equal(right.points, 500);
    assert.ok(right.body > 90);
  }
  if (kmh <= 125) {
    assert.equal(right.loops, 0);
    assert.equal(right.points, 0);
    // A slow kart never gets high enough to fall. It only slides back down.
    if (kmh >= 110) assert.ok(right.falls > 0 && right.body < 80);
  }
  // Going straight on is always safe.
  const straight = ride(kmh / 3.6, 0);
  assert.deepEqual([straight.falls, straight.body], [0, 100]);
}
console.table(rows);
// The entry line hardly matters, so a loop is about speed and not luck.
for (const x of [-2.5, -1.3, 1.3, 2.5])
  for (const steer of [-1, 1]) {
    for (const kmh of [145, 155, 165]) {
      const r = ride(kmh / 3.6, steer, {}, x);
      assert.ok(r.loops === 1 && r.body > 90);
    }
    for (const kmh of [95, 120])
      assert.equal(ride(kmh / 3.6, steer, {}, x).loops, 0);
  }
// A second loop takes a very fast run and a turn right at the entrance.
// Trying it too slowly drops the kart from the ceiling.
for (const x of [-1.2, 1.2])
  for (const steer of [-1, 1]) {
    for (const lead of [0, 6]) {
      const fast = ride(162 / 3.6, steer, {}, x, 2, lead);
      assert.deepEqual([fast.loops, fast.points], [2, 1500]);
      assert.ok(fast.body > 90);
      const slow = ride(145 / 3.6, steer, {}, x, 2, lead);
      // The fall also takes back the points for the first loop.
      assert.deepEqual([slow.loops, slow.points], [0, 0]);
      const stop = ride(145 / 3.6, steer, {}, x, 1, lead);
      assert.ok(slow.total < stop.total);
      assert.ok(slow.falls > 0 && slow.body < 80);
    }
    const late = ride(162 / 3.6, steer, {}, x, 2, 24);
    assert.equal(late.loops, 1);
  }
// Letting go a little late after one loop is still safe.
for (const x of [-1, 0, 1])
  for (const kmh of [145, 155, 165]) {
    const r = new Race();
    r.s = pipe.start - 2;
    r.v = kmh / 3.6;
    r.x = x;
    let after = 0;
    while (!r.result) {
      if (r.loops) after += 1 / 120;
      const turning = r.s > pipe.start + 6 && after < 0.15;
      r.step(1 / 120, turning ? 1 : 0, false);
    }
    assert.ok(r.loops === 1 && r.body > 90);
  }
// Wide tires hold on where narrow ones slip.
assert.equal(ride(138 / 3.6, 1, { tireWidth: 0.16 }).loops, 0);
assert.equal(ride(145 / 3.6, 1, { tireWidth: 0.34 }).loops, 1);
// Steer at random through the far end. Nobody may fly out of the opening top,
// cross the line in the air or leave the course.
{
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) {
    const r = new Race();
    r.s = pipe.start - 2;
    r.v = 18 + random() * 27;
    r.x = random() * 6 - 3;
    if (i % 5 === 0) r.body = 0;
    const from = pipe.start + 5 + random() * 90,
      until = from + 20 + random() * 110,
      side = random() < 0.5 ? -1 : 1,
      after = i % 3 ? 0 : -side;
    while (!r.result && r.time < 40) {
      r.step(1 / 120, r.s < from ? 0 : r.s < until ? side : after, false);
      const { across, up } = r.pose;
      assert.ok(up + r.y < 2 * pipe.radius + 1 && Math.abs(across) < 7);
      if (r.s > pipe.end + 25)
        assert.ok(up + r.y < 5, "still up after the pipe");
    }
    assert.ok(r.result && r.y < 1);
  }
}
// Wrecked karts must also come out of the pipe or lose their last wheel.
for (const v of [15, 25, 35, 45])
  for (const steer of [-1, 0, 1]) {
    const r = new Race();
    r.body = 0;
    r.s = pipe.start - 2;
    r.v = v;
    while (!r.result && r.time < 40) r.step(1 / 120, steer, false);
    assert.ok(r.result, "wreck stuck");
  }
// Karts on opposite walls do not touch, and neighbours across the top do.
const top = Math.PI * pipe.radius;
const pair = (xa, xb) => {
  const a = new Race(),
    b = new Race();
  a.s = b.s = middle;
  a.x = xa;
  b.x = xb;
  bump(a, b);
  return a.x !== xa;
};
assert.ok(!pair(-top / 2, top / 2));
assert.ok(pair(top - 0.5, 0.5 - top));
// CPU drivers stay low and undamaged.
for (const level of ["Easy", "Normal", "Hard"]) {
  const r = new Race(),
    other = new Race();
  other.s = 0;
  r.s = pipe.start - 2;
  r.v = 40;
  while (r.s < pipe.end) driveCPU(r, other, level);
  assert.deepEqual([r.body, r.loops], [100, 0]);
}
// Does a loop pay? It costs time but earns 500 points.
{
  const loop = ride(42, 1),
    straight = ride(42, 0);
  console.log("A loop costs", (loop.time - straight.time).toFixed(2), "s");
}
assert.ok(length > pipe.end + 30);
console.log("Pipe passed");
