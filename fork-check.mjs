import assert from "node:assert/strict";
import {
  Race,
  driveCPU,
  center,
  elevation,
  fork,
  offset,
  levels,
} from "./race.ts";

// Both routes must take the same time. Compare many approach speeds and
// positions with the same driver, then the whole race.
function pass(level, route, speed, x) {
  const race = new Race(),
    nobody = new Race();
  nobody.s = -999;
  race.s = fork.start - 45;
  race.v = speed;
  race.x = x;
  let place = null;
  while (race.s < fork.end && race.time < 60) {
    const before = [race.s, race.x, race.route];
    driveCPU(race, nobody, level, route);
    const now = center(race.s, race.route) + race.x;
    const old = center(before[0], before[2]) + before[1];
    // Changing coordinates must not make the kart jump sideways.
    assert.ok(Math.abs(now - old) < 0.75, "Kart moved suddenly");
    if (race.route) place = race.route;
  }
  assert.equal(place, route);
  assert.equal(race.route, 0);
  return race;
}
const rows = [];
for (const level of Object.keys(levels))
  for (const speed of [18, 24, 30, 34]) {
    const mean = (route) => {
      const all = [-3, -1.5, 0, 1.5, 3].map((x) =>
        pass(level, route, speed, x),
      );
      const average = (f) => all.reduce((a, r) => a + f(r), 0) / all.length;
      return {
        time: average((r) => r.time),
        body: average((r) => r.body),
        crowd: average((r) => r.crowd),
        exit: average((r) => r.v),
      };
    };
    const jump = mean(-1),
      slalom = mean(1);
    rows.push({
      level,
      speed,
      jump: +jump.time.toFixed(2),
      slalom: +slalom.time.toFixed(2),
      gap: +(jump.time - slalom.time).toFixed(3),
      exitGap: +(jump.exit - slalom.exit).toFixed(2),
      jumpBody: Math.round(jump.body),
      slalomBody: Math.round(slalom.body),
      jumpCrowd: Math.round(jump.crowd),
      slalomCrowd: Math.round(slalom.crowd),
    });
  }
console.table(rows);
for (const level of Object.keys(levels))
  for (const route of [-1, 1]) {
    const race = new Race(),
      nobody = new Race();
    nobody.s = -999;
    while (!race.result && race.time < 200)
      driveCPU(race, nobody, level, route);
    console.log(
      level,
      route < 0 ? "jump  " : "slalom",
      race.time.toFixed(2),
      race.result?.total,
      "body",
      Math.round(race.body),
    );
  }
for (const route of [-1, 1])
  for (const s of [fork.start, fork.end]) assert.equal(offset(s, route), 0);
assert.ok(elevation(fork.start) > elevation(fork.end));
// Easy drives past the ramp, so it keeps the speed lost on landing.
for (const row of rows)
  assert.ok(
    Math.abs(row.gap) <= (row.level === "Easy" ? 0.2 : 0.1),
    "Routes must take equal time",
  );
console.log("Fork passed");
