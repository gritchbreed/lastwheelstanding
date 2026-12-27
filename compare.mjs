import assert from "node:assert/strict";
import {
  Race,
  driveCPU,
  bump,
  updateDraft,
  standings,
  verdict,
  standard,
  turns,
  length,
  startLine,
  fullLength,
  ramps,
  rampSide,
  walls,
  fork,
  rampsOn,
  spread,
  hayRows,
  hayGap,
  isBank,
  obstacles,
} from "./race.ts";

// Hold the same lane with identical steering feedback for both runs.
function run(brake, hold = 1, route = 1) {
  let failure = null,
    held = false,
    frame = 0;
  const r = new Race();
  while (!r.gameOver && r.s < length && r.time < 140) {
    const turn = turns.find((t) => !isBank(t) && t > r.s - 14) ?? Infinity;
    const ramp = rampsOn(r.route).find((t) => t - r.s < 40 && t > r.s - 4);
    const row = hayRows.find(([t]) => t - r.s < 40 && t > r.s - 2.4);
    // Follow one side while the road divides, then return to the centre.
    const target = row
      ? hayGap(row[1])
      : ramp
        ? -2.7 * rampSide(ramp)
        : r.route
          ? 0
          : (r.s < fork.split ? route : Math.sign(r.x)) *
            spread(r.s + r.v * 0.35);
    const steer = Math.max(
      -1,
      Math.min(1, (target - r.x) * 0.52 - r.vx * 0.15),
    );
    if (frame++ % hold === 0)
      held =
        brake &&
        turn - r.s < Math.max(16, (r.v * r.v - 16 ** 2) / 26 + 15) &&
        r.v > 16;
    r.step(1 / 120, steer, held);
    if (!r.brake && failure === null) failure = r.s;
  }
  assert.ok(r.s >= length || (!brake && r.gameOver));
  return {
    wheels: r.wheelCount,
    time: r.time,
    kmh: r.peak * 3.6,
    hits: r.collisions,
    remaining: r.brake,
    failure,
    causes: [r.brakesGoneAt, r.wheelLostAt, r.stalledAt],
  };
}
const full = run(false);
const careful = run(true);
console.table({ full, careful });
// The result screen names the place where the brakes failed or a wheel went.
assert.ok(Math.abs(careful.causes[0] - careful.failure) < 1);
assert.deepEqual(careful.causes.slice(1), [null, null]);
assert.equal(full.causes[0], null);
assert.ok(full.causes[1] > startLine && full.causes[1] < length);
assert.ok(full.kmh > 100);
assert.ok(full.hits > careful.hits);
// A broken frame can now finish faster. The cost is wheel loss, not time.
assert.ok(full.wheels < careful.wheels);
assert.equal(careful.wheels, 4);
assert.equal(full.remaining, 100);
assert.equal(careful.remaining, 0);
// Test both continuous modulation and less frequent brake inputs.
for (const result of [
  careful,
  run(true, 1, -1),
  run(true, 8),
  run(true, 12),
  run(true, 20),
]) {
  // Taking the bypass through the water saves braking before turn two.
  assert.ok(Math.abs(result.failure - 1624) < 12);
  console.log(
    "Brake failure",
    Math.round(result.failure),
    "m",
    ((100 * (result.failure - startLine)) / fullLength).toFixed(2) + "%",
  );
}
// Each hay row blocks one side and leaves a clear line on the other.
for (const [s, side] of hayRows) {
  const pass = (x, mass = 140) => {
    const r = new Race({ ...standard, mass });
    let crashes = 0;
    r.event = (m) => {
      if (m.startsWith("HAY")) crashes++;
    };
    r.s = s - 4;
    r.x = x;
    r.v = 26;
    while (r.s < s + 3) r.step(1 / 120, 0, false);
    return { crashes, v: r.v, body: r.body };
  };
  const open = pass(hayGap(side)),
    blocked = pass(-hayGap(side)),
    heavy = pass(-hayGap(side), 200);
  assert.equal(open.crashes, 0);
  assert.equal(open.body, 100);
  assert.ok(blocked.crashes > 0 && blocked.body < 100);
  assert.ok(blocked.v < open.v * 0.9 && heavy.v > blocked.v);
}
{
  const cpu = new Race(),
    nobody = new Race();
  nobody.s = -999;
  cpu.event = (m) => assert.ok(!m.startsWith("HAY"), "Normal must clear hay");
  while (!cpu.result && cpu.time < 160) driveCPU(cpu, nobody);
  assert.ok(cpu.result?.finished);
}
console.log(hayRows.length, "hay rows passed");
const parked = new Race();
for (let i = 0; i < 2400; i++) parked.step(1 / 120, 0, true);
assert.equal(parked.brake, 100);
assert.equal(parked.s, startLine);

// Repeat the same approach, varying only the steering during flight.
function landing(input, speed = 28) {
  const r = new Race();
  r.s = 160;
  r.x = -3;
  r.v = speed;
  let jumps = 0;
  r.event = (m) => {
    if (m.startsWith("JUMP")) jumps++;
  };
  for (let i = 0; i < 240 && !r.rebound; i++)
    r.step(1 / 120, r.air > 0 ? input : 0, false);
  assert.ok(r.rebound);
  const origin = r.y;
  const impulse = r.vx;
  let height = 0,
    skid = 0;
  // Measure settling before the next obstacle at 253 m.
  for (let i = 0; i < 210; i++) {
    r.step(1 / 120, 0, false);
    height = Math.max(height, r.y - origin);
    skid = Math.max(skid, Math.abs(r.skid));
  }
  assert.equal(jumps, 1);
  assert.equal(r.recovery, 0);
  assert.ok(Math.abs(r.pitch) < 0.01 && Math.abs(r.skid) < 0.01);
  return { impulse, height, skid };
}
const straight = landing(0),
  left = landing(-1),
  right = landing(1),
  slow = landing(0, 18);
console.table({ straight, left, right, slow });
assert.ok(straight.height > slow.height);
assert.ok(left.impulse < 0 && right.impulse > 0);
assert.ok(right.skid > straight.skid);

for (const ramp of ramps) {
  for (const side of [-1, 1]) {
    const race = new Race();
    race.s = ramp - 10;
    race.x = 3 * side;
    race.v = 23;
    let height = 0;
    while (race.s < ramp + 5) {
      race.step(1 / 120, 0, false);
      height = Math.max(height, race.y);
    }
    assert.ok(side === rampSide(ramp) ? height > 2 : height === 0);
  }
}
for (const wall of walls) {
  for (let i = -66; i <= 66; i++) {
    const race = new Race();
    race.s = wall - 4;
    race.v = 30;
    race.x = i / 10;
    while (race.s < wall + 2) race.step(1 / 120, 0, false);
    assert.ok(race.hits.size > 0);
    // Two columns struck at once still count as one wall.
    assert.equal(race.smashPoints, 100);
  }
}
// Crates pay when they break. Hay never does, and neither does a crate that
// has already moved away.
for (const [i, [s, x, route, hay]] of obstacles.entries()) {
  if (walls.includes(s) || route) continue;
  for (const there of [true, false]) {
    const race = new Race();
    race.s = s - 1.5;
    race.x = x;
    race.v = 20;
    obstacles.forEach((_, j) => j !== i && race.hits.add(j));
    race.hitBox = () => there;
    const gains = [];
    race.scored = (label, points) => gains.push([label, points]);
    while (race.s < s + 0.5) race.step(1 / 120, 0, false);
    assert.ok(race.hits.has(i));
    const paid = there && !hay;
    assert.equal(race.smashPoints, paid ? 50 : 0);
    assert.deepEqual(
      gains.filter(([label]) => label === "BOX BLAST"),
      paid ? [["BOX BLAST", 50]] : [],
    );
  }
}
console.log(
  ramps.length * 2,
  "ramp approaches and",
  walls.length * 133,
  "wall approaches passed",
);

function approach(ramp, x, v, spec = {}) {
  const r = new Race({ ...standard, ...spec });
  r.s = ramp - 11;
  r.x = x;
  r.v = v;
  let tilt = 0;
  for (let i = 0; i < 480 && r.s < ramp + 55; i++) {
    r.step(1 / 120, 0, false);
    if (Math.abs(r.tilt) > Math.abs(tilt)) tilt = r.tilt;
  }
  return { tilt, damage: r.lastDamage, body: r.body, landings: r.landings };
}
for (const t of ramps) {
  const side = rampSide(t);
  const clean = approach(t, 3 * side, 30),
    partial = approach(t, 0, 30),
    avoid = approach(t, -3 * side, 30);
  assert.equal(partial.landings, 1);
  assert.equal(clean.landings, 1);
  assert.equal(avoid.damage, 0);
  assert.ok(partial.tilt * side > 0.5);
  assert.ok(partial.damage > clean.damage);
  assert.ok(partial.damage > approach(t, 0, 20).damage);
  assert.ok(partial.damage > approach(t, 0, 30, { durability: 160 }).damage);
  assert.equal(approach(t, 0, 35, { durability: 50 }).body, 0);
  console.log(
    t,
    clean.damage.toFixed(1),
    partial.damage.toFixed(1),
    avoid.damage,
  );
}

// One side on a ramp drops back, lands on the roof or rolls right over,
// depending on speed, track width and height.
function rollover(ramp, x, v, spec = {}) {
  const r = new Race({ ...standard, ...spec });
  obstacles.forEach((_, i) => r.hits.add(i));
  r.s = ramp - 11;
  r.x = x * rampSide(ramp);
  r.v = v;
  let kind = "none",
    damage = 0;
  r.event = (m) => {
    if (kind !== "none") return;
    if (m === "SIDE SLAM!") kind = "slam";
    if (m === "UPSIDE DOWN!") kind = "roof";
    if (m === "HARD LANDING!") kind = "roll";
    if (m.startsWith("JUMP")) kind = "jump";
    if (kind !== "none") damage = r.lastDamage;
  };
  while (r.s < ramp + 60 && kind === "none") r.step(1 / 120, 0, false);
  const points = r.stuntPoints;
  // Wherever it lands, the kart ends up on its wheels again.
  for (let i = 0; i < 360 && (r.roll || r.roof); i++) r.step(1 / 120, 0, false);
  assert.ok(!r.roll);
  assert.equal(r.roof, false);
  return { kind, damage, points, after: r.stuntPoints };
}
for (const t of ramps) {
  const slam = rollover(t, 0.6, 20);
  const roof = rollover(t, 0.6, 37.5);
  const roll = rollover(t, 0.6, 42);
  assert.deepEqual([slam.kind, roof.kind, roll.kind], ["slam", "roof", "roll"]);
  assert.equal(roll.after, 350);
  assert.equal(roof.points, 0);
  assert.equal(roof.after, 0);
  assert.ok(roof.damage > slam.damage && roll.damage > slam.damage);
  assert.ok(roof.damage > rollover(t, 3, 30).damage);
  // The usual racing speed over most ramps does not roll the kart.
  assert.equal(rollover(t, 0.6, 35).kind, "slam");
  for (const v of [20, 28, 35, 40]) {
    assert.equal(rollover(t, 3.4, v).kind, "jump");
    assert.equal(rollover(t, -3, v).kind, "none");
  }
  for (const spec of [{ track: 2.9 }, { height: 0.5 }])
    assert.ok(["slam", "jump"].includes(rollover(t, 0.6, 42, spec).kind));
  for (const spec of [{ track: 2 }, { height: 1 }])
    assert.equal(rollover(t, 0.6, 34, spec).kind, "roll");
}
console.log("ramp rollovers passed");

// The last wheel can avoid a ramp with late left and right presses. The first
// ramp is left out, because it follows a bend which needs brakes.
for (const ramp of ramps.slice(1))
  for (const wheel of [0, 1, 2, 3])
    for (const x of [-3, 0, 3]) {
      const r = new Race();
      obstacles.forEach((_, i) => r.hits.add(i));
      r.body = 0;
      r.wheelCount = 1;
      r.wheels.forEach((w, i) => (w.attached = i === wheel));
      r.s = ramp - 60;
      r.x = x;
      r.v = 25;
      const target = -3.2 * rampSide(ramp),
        presses = [];
      while (r.s < ramp + 3 && !r.gameOver) {
        const error = target - r.x - r.vx * 0.35;
        presses.push(Math.abs(error) > 0.6 ? Math.sign(error) : 0);
        // A quarter of a second passes before the driver reacts.
        r.step(1 / 120, presses.at(-31) ?? 0, false);
        assert.ok(!r.wheels.some((w) => w.ramp && w.h > 0.1), `Ramp ${ramp}`);
      }
      assert.ok(!r.gameOver);
    }
console.log("Last wheel avoids the ramps");

const broken = new Race();
broken.v = 30;
broken.body = 1;
const lost = [];
broken.wheelLost = (i) => lost.push(i);
for (const dir of [1, -1, 1, -1]) {
  const speed = broken.v;
  broken.collide(16000, dir, "wall");
  // Walls slow a wreck, but less than an intact kart.
  assert.ok(broken.v < speed && broken.v > speed * 0.5);
  // Losing the last wheel does not end the race by itself.
  assert.equal(broken.result, null);
  if (lost.length < 4)
    for (let i = 0; i < 85; i++) broken.step(1 / 120, 0, false);
}
assert.equal(new Set(lost).size, 4);
const lastWheel = { s: broken.s, time: broken.time };
while (!broken.result && broken.time < 200) broken.step(1 / 120, 0, false);
assert.ok(broken.gameOver && broken.s > lastWheel.s + 5);
// The time counts to the last wheel, the distance to the end of the slide.
assert.equal(broken.result.time, lastWheel.time);
const frozen = broken.s;
broken.step(1 / 120, 1, false);
assert.equal(broken.s, frozen);
console.log("Reduced wall drag and wheel loss verified", lost);

// Coasting down the plunge, climbing out of the dip and restarting on the rise.
const { grade, elevation } = await import("./race.ts");
function coast(s, v) {
  const r = new Race();
  r.s = s;
  r.v = v;
  for (let i = 0; i < 60; i++) r.step(1 / 120, 0, false);
  return r.v;
}
assert.ok(coast(1385, 20) > coast(5, 20));
assert.ok(coast(1471, 20) < 20);
assert.ok(coast(1471, 0) > 0);
for (let i = 1; i < length; i++)
  assert.ok(
    Math.abs(elevation(i - 1) - elevation(i) - (grade(i) + grade(i - 1)) / 2) <
      1e-8,
  );
console.log(
  "Elevation, downhill acceleration, uphill deceleration and restart passed",
);

assert.equal(broken.result.finished, false);
assert.equal(broken.result.wheelPoints, 1200);
for (const key of ["finishPoints", "lastWheelPoints", "slidePoints"])
  assert.equal(broken.result[key], 0);
broken.coast(1 / 120);
assert.equal(broken.s, frozen);
for (const dir of [-1, 1]) {
  const kart = new Race();
  kart.v = 25;
  for (let i = 0; i < 28; i++) kart.step(1 / 120, dir, false);
  assert.ok(kart.driverLean * dir > 0.2);
  kart.step(1 / 120, -dir, false);
  assert.ok(kart.driverLean * dir > 0);
  for (let i = 0; i < 40; i++) kart.step(1 / 120, -dir, false);
  assert.ok(kart.driverLean * dir < 0);
}
function trickRun(direction, hold) {
  const r = new Race();
  r.x = -3;
  r.v = 30;
  r.s = 159;
  let t = 0;
  for (let i = 0; i < 300 && !r.landings; i++) {
    if (r.air > 0) t += 1 / 120;
    r.step(1 / 120, r.air && t < hold ? direction : 0, false);
  }
  assert.equal(r.landings, 1);
  assert.equal(r.distancePoints, Math.round(r.bestJump * 12));
  return r;
}
const levelJump = trickRun(0, 0);
for (const dir of [-1, 1]) {
  const jump = trickRun(dir, 2);
  assert.equal(jump.stuntPoints, 0);
  assert.equal(jump.bestJump, levelJump.bestJump);
  assert.equal(jump.lastDamage, levelJump.lastDamage);
}
for (const speed of [5, 32]) {
  const r = new Race();
  r.s = length - 0.01;
  r.time = 100;
  r.body = 10;
  r.v = speed;
  r.distancePoints = 200;
  r.step(1 / 120, 0, false);
  assert.equal(r.result.total, 12600);
  const score = r.result;
  for (let i = 0; i < 850; i++) r.coast(1 / 120);
  assert.ok(r.stopped && r.s > length);
  assert.equal(r.impactTime >= 0, speed === 32);
  assert.equal(r.result, score);
  assert.equal(r.time, score.time);
}
// Beyond the line, good brakes bring the kart to a gentle touch. Without them
// it hits the cushion and falls apart, which leaves the score alone.
for (const kmh of [115, 150])
  for (const [brake, braking] of [
    [60, true],
    [60, false],
    [0, true],
  ]) {
    const r = new Race();
    r.s = length - 0.01;
    r.time = 80;
    r.brake = brake;
    r.v = kmh / 3.6;
    r.step(1 / 120, 0, false);
    const score = r.result,
      total = score.total,
      lost = [];
    r.wheelLost = (i) => lost.push(i);
    let t = 0;
    while (!r.stopped && t < 10) {
      r.coast(1 / 120, 1, braking);
      t += 1 / 120;
    }
    const stops = brake > 0 && braking;
    assert.ok(t < 5.1);
    assert.ok(r.impactTime > 0);
    assert.ok(stops ? r.impactSpeed < 8 : r.impactSpeed > 25);
    assert.equal(lost.length, stops ? 0 : 4);
    assert.equal(r.wheelCount, stops ? 4 : 0);
    assert.ok(r.x > 0.5, "The driver can still steer");
    assert.equal(r.result, score);
    assert.equal(r.result.total, total);
    assert.equal(r.result.body, 100);
    assert.equal(r.gameOver, false);
  }
// A kart on its bare frame ignores the driver, and may slide over the line.
function slide(distance, steer, braking) {
  const r = new Race();
  r.s = length - distance;
  r.time = 80;
  r.v = 25;
  r.body = 0;
  r.wheelCount = 0;
  r.lastWheelAt = 80;
  for (const w of r.wheels) w.attached = false;
  for (let i = 0; i < 6000 && !r.result; i++) r.step(1 / 120, steer, braking);
  assert.ok(r.result);
  return r;
}
for (const distance of [15, 200]) {
  const free = slide(distance, 0, false),
    driven = slide(distance, 1, true);
  assert.deepEqual([free.s, free.x, free.v], [driven.s, driven.x, driven.v]);
  assert.equal(free.result.finished, distance === 15);
  assert.equal(free.gameOver, distance !== 15);
  assert.equal(free.result.slidePoints, distance === 15 ? 2500 : 0);
}
console.log("Slide without wheels and run-out passed");
console.log("Driver lean, steady jumps, damage and finish scoring passed");

{
  const rival = new Race(),
    human = new Race();
  rival.x = 2.15;
  human.x = -2.15;
  for (let i = 0; i < 120 * 150 && !rival.result && !rival.gameOver; i++)
    driveCPU(rival, human);
  assert.ok(rival.result && rival.bestJump > 0 && rival.brake < 100);
  assert.equal(verdict(broken, rival), "CPU WINS");
  assert.equal(verdict(rival, broken), "YOU WIN");
  assert.equal(verdict(rival, rival), "DRAW");
  const left = new Race(),
    right = new Race();
  left.x = -1;
  right.x = 1;
  left.vx = 5;
  bump(left, right);
  assert.ok(right.x - left.x >= standard.width && right.vx > left.vx);
  assert.ok(Math.abs(left.vx + right.vx - 5) < 1e-8);
  console.log("CPU drive, contact and verdict passed");
}

function wallHit(vx, mass = 140, durability = 100) {
  const r = new Race({ ...standard, mass, durability });
  // The road is wider before 40 m.
  r.s = 45;
  r.x = r.tuning.edge;
  r.v = 30;
  r.vx = vx;
  r.step(1 / 120, 0, false);
  return r.lastDamage;
}
assert.equal(wallHit(1), 0);
assert.ok(wallHit(20) > wallHit(10) * 3);
assert.ok(wallHit(10, 180) > wallHit(10));
assert.ok(wallHit(10, 140, 160) < wallHit(10));
const rear = new Race(),
  front = new Race();
front.s = startLine + 2.9;
rear.v = 30;
front.v = 10;
bump(rear, front);
assert.ok(rear.lastDamage > 0 && rear.lastDamage === front.lastDamage);
const trials = ["Easy", "Normal", "Hard"].map((level) => {
  const cpu = new Race(),
    other = new Race();
  cpu.x = 2.15;
  while (!cpu.gameOver && !cpu.result && cpu.time < 160)
    driveCPU(cpu, other, level);
  assert.ok(cpu.result);
  return { level, time: cpu.time, total: cpu.result.total };
});
console.table(trials);
assert.ok(
  trials[0].total < trials[1].total && trials[1].total < trials[2].total,
);

function dnf(progress, time) {
  const r = new Race();
  r.s = startLine + fullLength * progress;
  r.time = time;
  r.wheelCount = 1;
  r.body = 0;
  r.distancePoints = 850;
  r.stuntPoints = 1050;
  r.collide(16000, 1, "wall");
  // Let it finish rolling and sliding.
  for (let i = 0; i < 2400 && !r.result; i++) r.step(1 / 120, 0, false);
  return r;
}
function complete(wheels) {
  const r = new Race();
  r.s = length - 0.001;
  r.v = 20;
  r.time = 80;
  r.body = wheels === 4 ? 60 : 0;
  r.wheelCount = wheels;
  r.distancePoints = 320;
  r.stuntPoints = 350;
  r.step(1 / 120, 0, false);
  return r;
}
const wreck = dnf(0.95, 70),
  finisher = complete(4),
  survivor = complete(1);
// The last hit also rolls the kart, for 350 points.
assert.equal(wreck.result.total, 17343);
assert.equal(finisher.result.total, 15070);
assert.equal(standings(finisher).total, 15070);
assert.equal(standings(finisher, wreck).total, 15570);
assert.equal(standings(wreck, finisher).placePoints, 0);
assert.equal(standings(finisher, survivor).placePoints, 0);
const later = complete(4);
later.result = {
  ...later.result,
  time: later.result.time + 0.001,
  total: 15370,
};
assert.equal(standings(later, finisher).placePoints, 0);
assert.equal(verdict(finisher, later), "YOU WIN");
assert.equal(verdict(later, finisher), "CPU WINS");
{
  const a = new Race(),
    b = new Race(),
    solo = new Race();
  a.v = b.v = solo.v = 30;
  b.s = a.s + 6;
  updateDraft(a, b);
  assert.deepEqual([a.draft, b.draft], [1, 0]);
  a.step(1 / 120, 0, false);
  solo.step(1 / 120, 0, false);
  assert.ok(Math.abs(a.v - solo.v - (0.15 * a.tuning.drag * 900) / 120) < 1e-9);
  b.s = a.s + 13;
  updateDraft(b, a);
  assert.ok(a.draft > 0 && a.draft < 1);
  for (const change of [
    { x: 1.6 },
    { s: a.s + 2 },
    { s: a.s + 18 },
    { v: 15 },
    { route: 1 },
    { grounded: false },
    { roll: 1 },
    { wheelCount: 0 },
    { result: finisher.result },
  ]) {
    const original = { ...b };
    Object.assign(b, change);
    updateDraft(a, b);
    assert.deepEqual([a.draft, b.draft], [0, 0]);
    Object.assign(b, original);
  }
  b.s = a.s - 6;
  updateDraft(a, b);
  assert.deepEqual([a.draft, b.draft], [0, 1]);
}
assert.equal(verdict(wreck, finisher), "YOU WIN");
assert.equal(verdict(dnf(0.5, 40), finisher), "CPU WINS");
assert.equal(verdict(dnf(0.5, 40), dnf(0.6, 65)), "YOU WIN");
assert.equal(survivor.result.wheelPoints, 900);
assert.equal(survivor.result.lastWheelPoints, 2000);
assert.equal(survivor.result.finishPoints, 1500);
assert.equal(survivor.result.total, 18570);
// At the same pace, the closer to losing everything, the better, as long as
// the kart gets there.
const order = [
  complete(0),
  survivor,
  complete(2),
  complete(3),
  dnf(0.99, 80 * 0.99),
].map((r) => r.result.total - r.distancePoints - r.stuntPoints);
for (let i = 1; i < order.length; i++) assert.ok(order[i] < order[i - 1]);
console.log("DNF scoring and last-wheel finish passed");
