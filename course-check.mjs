// Checks the layout of every course and drives it, then plays it in Chrome.
// Each course needs its own process, because it is chosen when race.ts loads.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { courses } from "./courses.ts";

const [, , id, part] = process.argv;
if (!id) {
  const jobs = courses.flatMap((c) => ["layout", "play"].map((p) => [c.id, p]));
  const codes = await Promise.all(
    jobs.map(
      ([course, job]) =>
        new Promise((resolve) =>
          spawn(
            process.execPath,
            [
              "--no-warnings",
              "--experimental-strip-types",
              fileURLToPath(import.meta.url),
              course,
              job,
            ],
            { env: { ...process.env, COURSE: course }, stdio: "inherit" },
          ).once("exit", resolve),
        ),
    ),
  );
  process.exitCode = codes.every((code) => code === 0) ? 0 : 1;
} else if (part === "layout") await layout();
else await play();

async function layout() {
  const m = await import("./race.ts");
  const { Race, driveCPU, pipe, fork, length, ramps, obstacles, turns } = m;
  const course = courses.find((c) => c.id === id);
  assert.equal(length, course.length);

  // Bends follow each other without overlap and the road never turns too far.
  course.bends.forEach((b, i) => {
    const next = course.bends[i + 1];
    if (next) assert.ok(b.at + b.half <= next.at - next.half, "bend " + b.at);
  });
  for (let s = 0; s <= length + 100; s++) {
    assert.ok(Math.abs(m.heading(s)) < 0.75, "heading at " + s);
    assert.ok(Math.abs(m.heading(s + 1) - m.heading(s)) < 0.1);
    assert.ok(Math.abs(m.grade(s + 1) - m.grade(s)) < 0.05, "grade at " + s);
  }
  // Ramps and obstacles keep away from the pipe, the fork and the banks.
  const items = [...ramps, ...course.walls, ...m.hayRows.map(([s]) => s)];
  for (const s of [...items, ...course.singles.map(([s]) => s)]) {
    assert.ok(s < pipe.start - 4 || s > pipe.end + 4, "pipe at " + s);
    assert.ok(s < fork.start || s > fork.end, "fork at " + s);
  }
  for (const s of items) assert.equal(m.bankAt(s), undefined, "bank at " + s);
  for (const [s, x] of obstacles) assert.ok(Math.abs(m.rise(s, x)) < 0.02);
  for (const r of ramps)
    for (const [s] of obstacles)
      assert.ok(s < r - 9.5 || s > r + 2, "box on the ramp at " + s);
  for (const t of turns) {
    const from = t - m.reach(t),
      to = t + m.reach(t);
    assert.ok(to < pipe.start || from > pipe.end, "bend in the pipe");
    assert.ok(to < fork.start || from > fork.end, "bend in the fork");
    if (!m.isBank(t)) continue;
    for (const u of turns)
      assert.ok(u === t || Math.abs(u - t) > 44 + m.reach(u), "bank " + t);
  }
  for (let s = pipe.start; s <= pipe.end; s++)
    assert.ok(Math.abs(m.grade(s) - 0.22) < 0.002, "grade in the pipe");

  const nobody = new Race();
  nobody.s = -999;
  // Average many runs with small seeded steering errors.
  const table = {};
  for (const level of Object.keys(m.levels)) {
    let seed = 5,
      time = 0,
      total = 0,
      body = 0,
      brake = 0;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const runs = 30;
    for (let i = 0; i < runs; i++) {
      const r = new Race();
      r.x = random() * 4 - 2;
      const step = r.step.bind(r);
      let frame = 0,
        error = 0;
      r.step = (dt, steer, braking) => {
        if (frame++ % 36 === 0) error = (random() - 0.5) * 0.4;
        step(dt, Math.max(-1, Math.min(1, steer + error)), braking);
      };
      while (!r.result && r.time < 200) driveCPU(r, nobody, level);
      assert.ok(r.result?.finished, level + " did not finish");
      time += r.time / runs;
      total += r.result.total / runs;
      body += r.body / runs;
      brake += r.brake / runs;
    }
    table[level] = Object.fromEntries(
      Object.entries({ time, total, body, brake }).map(([k, v]) => [
        k,
        Number(v.toFixed(1)),
      ]),
    );
  }
  console.log(course.name);
  console.table(table);
  assert.ok(table.Easy.time > table.Normal.time);
  assert.ok(table.Normal.time > table.Hard.time);
  assert.ok(table.Easy.total < table.Normal.total);
  assert.ok(table.Normal.total < table.Hard.total);

  // Gentle bends can be taken flat out along the middle.
  for (const t of turns.filter(m.isGentle)) {
    const r = new Race();
    obstacles.forEach((_, i) => r.hits.add(i));
    r.s = t - m.reach(t) - 5;
    r.v = 43;
    r.event = (e) => assert.ok(!/CRASH|ROLL/.test(e), `${e} at ${r.s} m`);
    while (r.s < t + m.reach(t))
      r.step(
        1 / 120,
        Math.max(-1, Math.min(1, -r.x * 0.52 - r.vx * 0.15)),
        false,
      );
  }
  // The tightest bends are safe at their target speed but not at full speed.
  for (const t of turns.filter((t) => m.pace(t) < 1))
    for (const fast of [false, true]) {
      const r = new Race();
      const target = (r.tuning.target * m.pace(t)) / 3.6;
      obstacles.forEach((_, i) => r.hits.add(i));
      r.s = t - m.reach(t) - 5;
      r.v = fast ? 30 : target;
      let crashes = 0;
      r.event = (e) => /CRASH|ROLL/.test(e) && crashes++;
      while (r.s < t + m.reach(t) + 5)
        r.step(
          1 / 120,
          Math.max(-1, Math.min(1, -r.x * 0.52 - r.vx * 0.15)),
          !fast && r.v > target,
        );
      assert.equal(crashes > 0, fast, `Tight bend at ${t} m, fast: ${fast}`);
    }
  // One side of each hay row is open and the other is not.
  for (const [s, side] of m.hayRows)
    for (const open of [true, false]) {
      const r = new Race();
      r.s = s - 4;
      r.x = m.hayGap(side) * (open ? 1 : -1);
      r.v = 26;
      let crashes = 0;
      r.event = (e) => e.startsWith("HAY") && crashes++;
      while (r.s < s + 3) r.step(1 / 120, 0, false);
      assert.equal(crashes === 0, open, "hay at " + s);
    }
  // A fast kart gets round the pipe, and going straight is safe.
  for (const steer of [0, 1, -1]) {
    const r = new Race();
    r.s = pipe.start - 2;
    r.v = 150 / 3.6;
    while (r.s < pipe.end)
      r.step(1 / 120, r.s > pipe.start + 5 && !r.loops ? steer : 0, false);
    assert.equal(r.loops, Math.abs(steer));
    assert.ok(r.body > 90);
  }
  // Both routes of the fork take about the same time.
  for (const level of Object.keys(m.levels))
    for (const speed of [18, 24, 30, 34]) {
      const [a, b] = [-1, 1].map((route) => {
        let sum = 0;
        for (const x of [-3, -1.5, 0, 1.5, 3]) {
          const r = new Race();
          // Only the fork itself is compared.
          obstacles.forEach(([s], i) => s < fork.start && r.hits.add(i));
          r.s = fork.start - 45;
          r.v = speed;
          r.x = x;
          while (r.s < fork.end) driveCPU(r, nobody, level, route);
          sum += r.time / 5;
        }
        return sum;
      });
      assert.ok(Math.abs(a - b) <= 0.2, `Fork ${level} ${speed}: ${a - b} s`);
    }
  console.log(course.name, "layout passed");
}

async function play() {
  const { chromium } = await import("playwright");
  const course = courses.find((c) => c.id === id);
  const other = courses[(courses.indexOf(course) + 1) % courses.length];
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 640, height: 360 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      window.shaders = 0;
      const proto = WebGL2RenderingContext.prototype,
        link = proto.linkProgram;
      proto.linkProgram = function (...args) {
        window.shaders++;
        return link.apply(this, args);
      };
      const raf = window.requestAnimationFrame.bind(window);
      let t = performance.now();
      window.requestAnimationFrame = (cb) => raf(() => cb((t += 101)));
    });
    const ready = () =>
      page.waitForSelector("#start:enabled", { timeout: 20000 });
    await page.goto(
      pathToFileURL("LastWheelStanding.html").href + "?course=" + other.id,
    );
    await ready();
    assert.equal(await page.innerText("#course"), other.name);
    await Promise.all([
      page.waitForURL("**course=" + id),
      page.click("#course"),
    ]);
    await ready();
    assert.equal(await page.innerText("#course"), course.name);
    // The choice is remembered without the address.
    await page.goto(pathToFileURL("LastWheelStanding.html").href);
    await ready();
    assert.equal(await page.innerText("#course"), course.name);
    await page.waitForTimeout(300);
    await page.click("#start");
    assert.ok(!(await page.isVisible("#course")), "No switch during a race");
    const before = await page.evaluate(() => window.shaders);
    await page.waitForSelector("#result:visible", { timeout: 90000 });
    assert.equal(await page.evaluate(() => window.shaders), before);
    await page.keyboard.press("r");
    await page.waitForSelector("body.play");
    await page.waitForFunction(
      () => document.querySelector("#body").textContent === "100%",
      null,
      { timeout: 5000 },
    );
    assert.deepEqual(errors, []);
    console.log(course.name, "play passed");
  } finally {
    await browser.close();
  }
}
