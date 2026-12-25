import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads";
import { Race, driveCPU, levels, standard } from "./race.ts";
import { conflict, controls } from "./controls.ts";

// Change one kart value at a time and report what it does to a whole race.
// Usage: node --experimental-strip-types spec-sweep.mjs [Easy|Normal|Hard]
const runs = 24;
const level = process.argv[2] ?? "Normal";
if (!Object.hasOwn(levels, level)) throw new Error("Unknown level " + level);

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Every value meets the same starting positions and steering errors.
function drive(spec, level, seed) {
  const next = random(seed * 7919 + 1);
  const race = new Race(spec),
    nobody = new Race();
  nobody.s = -999;
  race.x = next() * 4 - 2;
  const step = race.step.bind(race);
  let frame = 0,
    error = 0;
  race.step = (dt, steer, braking) => {
    if (frame % 36 === 0) error = (next() - 0.5) * 0.4;
    step(dt, Math.max(-1, Math.min(1, steer + error)), braking);
  };
  while (!race.result && frame++ < 120 * 240) driveCPU(race, nobody, level);
  return race;
}
function measure({ key, value, level }) {
  const spec = { ...standard, ...(key && { [key]: value }) };
  const races = Array.from({ length: runs }, (_, i) => drive(spec, level, i));
  const done = races.filter((r) => r.result?.finished);
  const mean = (list, f) =>
    list.length ? list.reduce((sum, r) => sum + f(r), 0) / list.length : NaN;
  const time = mean(done, (r) => r.time);
  return {
    key,
    value,
    // Time only counts finished races. Read it together with "finished".
    time,
    error: Math.sqrt(mean(done, (r) => (r.time - time) ** 2) / done.length),
    top: mean(races, (r) => r.peak * 3.6),
    brake: mean(races, (r) => r.brake),
    damage: mean(races, (r) => 100 - r.body),
    crashes: mean(races, (r) => r.collisions),
    finished: (100 * done.length) / runs,
    points: mean(races, (r) => r.result?.total ?? 0),
    setup: conflict(spec) ? "needs other changes" : "ok",
  };
}

if (!isMainThread) {
  parentPort.postMessage(workerData.map(measure));
} else {
  const jobs = [
    { key: "", value: 0, level },
    ...controls.flatMap(([key, , , min, max]) =>
      [min, max].map((value) => ({ key, value, level })),
    ),
  ];
  const count = Math.max(1, Math.min(6, availableParallelism() - 1));
  const results = (
    await Promise.all(
      Array.from(
        { length: count },
        (_, i) =>
          new Promise((resolve, reject) => {
            const worker = new Worker(new URL(import.meta.url), {
              workerData: jobs.filter((_, j) => j % count === i),
              argv: [level],
            });
            worker.once("message", resolve);
            worker.once("error", reject);
          }),
      ),
    )
  ).flat();
  const find = (key, value) =>
    results.find((r) => r.key === key && r.value === value);
  const base = find("", 0);
  const row = (r, name, value) => ({
    name,
    value,
    "time s": +r.time.toFixed(2),
    "± s": +r.error.toFixed(2),
    "vs standard s": +(r.time - base.time).toFixed(2),
    "top km/h": Math.round(r.top),
    "brake left %": Math.round(r.brake),
    "damage %": Math.round(r.damage),
    crashes: +r.crashes.toFixed(1),
    "finished %": Math.round(r.finished),
    points: Math.round(r.points),
    setup: r.setup,
  });
  const rows = controls.flatMap(([key, name, unit, min, max]) => [
    row(find(key, min), name, `${min} ${unit}`.trim()),
    row(base, name, `${standard[key]} ${unit}`.trim()),
    row(find(key, max), name, `${max} ${unit}`.trim()),
  ]);
  console.table(rows);
  const cell = (v) => (Number.isNaN(v) ? "" : String(v));
  mkdirSync("test-output", { recursive: true });
  const file = `test-output/spec-sweep-${level.toLowerCase()}.csv`;
  // The byte order mark lets Excel read the degree and plus-minus signs.
  writeFileSync(
    file,
    "\ufeff" +
      [Object.keys(rows[0]), ...rows.map((r) => Object.values(r).map(cell))]
        .map((r) => r.join(","))
        .join("\r\n"),
  );
  console.log(`${level}, ${runs} races per value. Saved to ${file}`);
}
