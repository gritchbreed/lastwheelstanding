import assert from "node:assert/strict";
import { availableParallelism } from "node:os";
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads";
import { Race, driveCPU, levels, standard } from "./race.ts";

// Compare average scores under small seeded steering errors. Loose debris and
// kart contact are left out, so these are balance trends, not exact race odds.
const runs = 40;
const limits = [26, 31, 36, 42];
const masses = [90, 115, 140, 170, 200];

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function drive({ mode, mass = standard.mass, limit }, seed) {
  const next = random(seed * 7919 + 1);
  const race = new Race({ ...standard, mass });
  const nobody = new Race();
  nobody.s = -999;
  race.x = next() * 4 - 2;
  const step = race.step.bind(race);
  let frame = 0,
    error = 0;
  race.step = (dt, steer, braking) => {
    if (frame % 36 === 0) error = (next() - 0.5) * 0.4;
    step(dt, Math.max(-1, Math.min(1, steer + error)), braking);
  };
  const saved = levels.Hard.limit;
  if (limit) levels.Hard.limit = limit;
  while (!race.result && frame < 120 * 240) {
    if (mode === "idle") race.step(1 / 120, 0, false);
    else driveCPU(race, nobody, mode);
    frame++;
  }
  levels.Hard.limit = saved;
  return race;
}
function sample(job) {
  const races = Array.from({ length: runs }, (_, i) => drive(job, i));
  const average = (value) => races.reduce((sum, r) => sum + value(r), 0) / runs;
  return {
    ...job,
    // A kart which never finishes scores nothing.
    total: Math.round(average((r) => r.result?.total ?? 0)),
    time: Number(average((r) => r.time).toFixed(1)),
    crowd: Math.round(average((r) => r.result?.crowd ?? 0)),
    finished: Math.round(100 * average((r) => Number(!!r.result?.finished))),
    stuck: races.filter((r) => !r.result).length,
  };
}

if (!isMainThread) {
  parentPort.postMessage(workerData.map(sample));
} else {
  const jobs = [
    ...["idle", "Easy", "Normal", "Hard"].map((mode) => ({ mode })),
    ...masses.flatMap((mass) =>
      limits.map((limit) => ({ mode: "Hard", mass, limit })),
    ),
  ];
  const count = Math.max(1, Math.min(4, availableParallelism() - 1));
  const results = (
    await Promise.all(
      Array.from(
        { length: count },
        (_, i) =>
          new Promise((resolve, reject) => {
            const worker = new Worker(new URL(import.meta.url), {
              workerData: jobs.filter((_, j) => j % count === i),
            });
            worker.once("message", resolve);
            worker.once("error", reject);
          }),
      ),
    )
  ).flat();
  const byMode = Object.fromEntries(
    results.filter((r) => !r.mass).map((r) => [r.mode, r]),
  );
  // Each mass may use the corner speed which suits it best.
  const byMass = masses.map((mass) =>
    results
      .filter((r) => r.mass === mass)
      .reduce((a, b) => (b.total > a.total ? b : a)),
  );
  console.table(["idle", "Easy", "Normal", "Hard"].map((mode) => byMode[mode]));
  console.table(byMass);
  const totals = byMass.map((r) => r.total);
  const spread = Math.max(...totals) / Math.min(...totals) - 1;
  // Only reported. The prototype shows the full effect of mass, and the native
  // app will balance it with other limits.
  console.log("Mass spread " + (spread * 100).toFixed(1) + "%");
  assert.ok(byMode.idle.total < byMode.Easy.total, "Idle must lose to Easy");
  assert.ok(byMode.Easy.total < byMode.Normal.total);
  assert.ok(byMode.Normal.total < byMode.Hard.total);
  console.log("Balance passed");
}
