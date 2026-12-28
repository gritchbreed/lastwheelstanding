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
  const { pit, puddles, rampSide } = m;
  const runWater = (start, end, x, speed, steer = 0) => {
    const r = new Race();
    r.s = start;
    r.v = speed / 3.6;
    r.x = x;
    let entries = 0,
      entryVx = 0,
      lock = 0,
      yaw = 0;
    const direction = Math.sign(steer);
    r.splash = () => {
      entries++;
      entryVx = r.vx;
    };
    while (r.s < end && !r.result && r.time < 10) {
      r.step(1 / 120, entries ? 0 : steer, false);
      if (entries === 1) {
        lock = Math.max(lock, Math.abs(r.steering));
        yaw = Math.max(yaw, direction ? direction * r.skid : Math.abs(r.skid));
      }
    }
    assert.ok(r.s >= end);
    return { r, entries, entryVx, lock, yaw };
  };
  const lip = course.pit.ramp;
  const lane = 3 * rampSide(lip);
  const jump = (speed, x = lane) => runWater(lip - 12, pit.end + 1, x, speed);
  const clean = jump(90),
    short = jump(70),
    bypass = jump(70, -lane);
  assert.deepEqual(
    [clean.entries, clean.r.waterPoints, clean.r.wet],
    [0, 200, 0],
  );
  for (const { entries, r } of [short, bypass]) {
    assert.deepEqual([entries, r.waterPoints], [1, 100]);
    assert.ok(r.tireGrip >= 0.7 && r.tireGrip < 0.73);
  }
  assert.ok(short.r.v > bypass.r.v);
  assert.equal(bypass.r.body, 100);
  assert.equal(puddles.length, 2);
  for (const pool of puddles) {
    const lane = pool.side * 3;
    const wet = runWater(pool.start - 1, pool.end + 0.2, lane, 90);
    const dry = runWater(pool.start - 1, pool.end + 0.2, -lane, 90);
    assert.deepEqual([wet.entries, dry.entries, wet.r.waterPoints], [1, 0, 0]);
    assert.ok(wet.r.v / dry.r.v > 0.9 && wet.r.v / dry.r.v < 0.95);
    assert.equal(wet.lock, 0);
    assert.equal(wet.yaw, 0);
    assert.equal(dry.r.tireGrip, 1);
    const turn = (steer) =>
      runWater(pool.start - 2, pool.end + 0.2, lane, 90, steer);
    for (const steer of [-1, 1]) {
      const spin = turn(steer);
      assert.ok(spin.lock > 0.95 && spin.yaw > 0.9 && spin.yaw < 1.1);
      assert.ok(spin.entryVx * steer < -1);
      assert.ok(spin.r.vx * steer < 0);
      const mild = turn(steer * 0.15);
      assert.ok(mild.yaw > 0 && mild.yaw < spin.yaw);
      const counter = turn(steer);
      for (let i = 0; i < 84; i++) {
        spin.r.step(1 / 120, 0, false);
        counter.r.step(1 / 120, -steer, false);
      }
      assert.ok((spin.r.x - counter.r.x) * steer > 0.2);
    }
    for (let i = 0; i < 84; i++) wet.r.step(1 / 120, 0, false);
    assert.ok(Math.abs(wet.r.tireGrip - 0.08) < 1e-6);
    for (let i = 84; i < 365; i++) wet.r.step(1 / 120, 0, true);
    assert.equal(wet.r.tireGrip, 1);
  }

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
  // The start hill runs smoothly into the course and is wide enough for four.
  const { startLine, lanes, apron } = m;
  assert.equal(new Race().s, startLine);
  assert.ok(m.grade(startLine) > 0.85, "The start must be steep");
  for (let s = m.roadStart; s < 60; s++) {
    const fall = (m.grade(s) + m.grade(s + 1)) / 2;
    assert.ok(Math.abs(m.elevation(s) - m.elevation(s + 1) - fall) < 1e-8);
    assert.ok(Math.abs(apron(s + 1) - apron(s)) < 0.1, "width at " + s);
  }
  assert.equal(apron(startLine), course.apron.width);
  assert.equal(apron(course.apron.end), 0);
  // Karts from every lane merge without touching a wall.
  for (const x of lanes) {
    const r = new Race();
    r.x = x;
    r.event = (e) => assert.fail(e + " from lane " + x);
    while (r.s < course.apron.end) {
      assert.ok(!r.offRoad, "off the road from lane " + x);
      const target = Math.max(-4, Math.min(4, x));
      const steer = (target - r.x) * 0.52 - r.vx * 0.15;
      r.step(1 / 120, Math.max(-1, Math.min(1, steer)), false);
      assert.ok(Math.abs(r.x) < r.tuning.edge + apron(r.s) - 0.02);
    }
    assert.ok(Math.abs(r.x) < 5 && r.body === 100);
  }
  // Braking at the warning on screen is early enough for the first tight bend.
  {
    const r = new Race();
    const t = turns.find((t) => !m.isGentle(t) && !m.isBank(t));
    const target = (r.tuning.target * m.pace(t)) / 3.6;
    obstacles.forEach((_, i) => r.hits.add(i));
    r.event = (e) => assert.ok(!/CRASH|ROLL/.test(e), e + " at " + r.s);
    let entry = 0;
    while (r.s < t + m.reach(t)) {
      const warned =
        t - r.s <
        Math.max(
          47,
          r.v * 1.1 +
            (r.v ** 2 - target ** 2) / Math.max(3, 38 * r.tuning.brake - 12),
        );
      // Pass a ramp on its free side.
      const near = ramps.find((at) => at > r.s - 4 && at - r.s < 60);
      const x = near ? -2.7 * rampSide(near) : 0;
      r.step(
        1 / 120,
        Math.max(-1, Math.min(1, (x - r.x) * 0.52 - r.vx * 0.15)),
        warned && r.v > target,
      );
      if (!entry && r.s >= t - m.reach(t)) entry = r.v;
    }
    assert.ok(entry < target + 1, "Too fast for the bend at " + t);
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
      brake = 0,
      finished = 0,
      stalled = 0;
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
      // An expert course may defeat a fast driver, but never a careful one.
      if (!course.expert || level === "Easy")
        assert.ok(r.result?.finished, level + " did not finish");
      finished += (100 * Number(!!r.result?.finished)) / runs;
      stalled += (100 * Number(r.stalledAt !== null)) / runs;
      time += r.time / runs;
      total += r.result.total / runs;
      body += r.body / runs;
      brake += r.brake / runs;
    }
    table[level] = Object.fromEntries(
      Object.entries({
        time,
        total,
        body,
        brake,
        "finished %": finished,
        "stalled %": stalled,
      }).map(([k, v]) => [k, Number(v.toFixed(1))]),
    );
  }
  console.log(course.name);
  console.table(table);
  assert.ok(table.Easy.time > table.Normal.time);
  assert.ok(table.Normal.time > table.Hard.time);
  assert.ok(table.Easy.total < table.Normal.total);
  assert.ok(table.Normal.total < table.Hard.total);

  // Speed carries a kart over a climb. One which brakes before it stalls.
  // Every climb asks for more speed than the one before.
  const needs = m.climbs.map((c) => {
    const climb = (kmh) => {
      const r = new Race();
      obstacles.forEach((_, i) => r.hits.add(i));
      r.s = c.start - 2;
      r.v = kmh / 3.6;
      while (r.s < c.end)
        r.step(
          1 / 120,
          Math.max(-1, Math.min(1, -r.x * 0.52 - r.vx * 0.15)),
          false,
        );
      return r;
    };
    let need = 60;
    while (climb(need).stalledAt !== null) need += 5;
    const slow = climb(need - 40),
      fast = climb(need);
    assert.ok(slow.stalledAt > c.start && slow.time > fast.time + 1);
    return {
      at: c.start,
      "needs km/h": need,
      "fast s": Number(fast.time.toFixed(1)),
      "slow s": Number(slow.time.toFixed(1)),
    };
  });
  if (needs.length) console.table(needs);
  needs.forEach((n, i) => {
    assert.ok(n["needs km/h"] < 190, "climb too steep at " + n.at);
    if (i) assert.ok(n["needs km/h"] > needs[i - 1]["needs km/h"]);
  });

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
  // CPU uses real steering and releases the wheel after its chosen loop count.
  for (const [level, speed, body, expected, deficit = 0] of [
    ["Easy", 165, 100, 0],
    ["Normal", 120, 100, 0],
    ["Normal", 150, 10, 0],
    ["Normal", 150, 100, 1],
    ["Normal", 165, 100, 1],
    ["Hard", 150, 100, 1],
    ["Hard", 165, 100, 2],
    ["Hard", 160, 100, 1],
    ["Hard", 160, 100, 2, 500],
  ]) {
    const r = new Race(),
      other = new Race();
    other.s = 0;
    r.s = pipe.start - 2;
    r.body = body;
    other.stuntPoints = deficit;
    r.v = speed / 3.6;
    while (r.s < pipe.end && r.time < 20 && !r.result)
      driveCPU(r, other, level);
    assert.ok(r.s >= pipe.end);
    assert.deepEqual([r.body, r.loops], [body, expected], level + " " + speed);
    assert.equal(r.stuntPoints, [0, 500, 1500][expected]);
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
  // The button moves on by one course, so begin at the one before.
  const other =
    courses[(courses.indexOf(course) + courses.length - 1) % courses.length];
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
      // Frames which waited at the gate, and those which moved before it fell.
      window.waited = window.early = 0;
      const text = (q) => document.querySelector(q)?.textContent;
      window.requestAnimationFrame = (cb) =>
        raf(() => {
          cb((t += 101));
          if (!/READY|SET/.test(text("#notice"))) return;
          if (document.querySelector("#paused").open) return;
          window.waited++;
          if (text("#clock") !== "00:00.00" || text("strong") !== "0")
            window.early++;
        });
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
    // Pausing at the gate stops the lights as well.
    await page.evaluate(() => {
      document.querySelector("#start").click();
      document.querySelector("#pause").click();
    });
    await page.waitForTimeout(700);
    assert.ok(await page.isVisible("#paused"));
    assert.equal(await page.innerText("#clock"), "00:00.00");
    await page.click("#resume");
    assert.ok(!(await page.isVisible("#course")), "No switch during a race");
    const before = await page.evaluate(() => window.shaders);
    await page.waitForSelector("#result:visible", { timeout: 90000 });
    assert.equal(await page.evaluate(() => window.shaders), before);
    // About two seconds at the gate in steps of a tenth.
    const gate = () => page.evaluate(() => [window.waited, window.early]);
    const [first, early] = await gate();
    assert.ok(first >= 18 && first <= 21, "Wait at the gate: " + first);
    assert.equal(early, 0);
    await page.keyboard.press("r");
    await page.waitForSelector("body.play");
    await page.waitForFunction(
      () => document.querySelector("#body").textContent === "100%",
      null,
      // Polling by time, because frames are counted here.
      { timeout: 5000, polling: 50 },
    );
    // A new try waits only half as long.
    await page.waitForFunction(
      () => document.querySelector("#clock").textContent > "00:01.00",
      null,
      { timeout: 10000, polling: 50 },
    );
    const [both, moved] = await gate();
    assert.ok(both - first >= 8 && both - first <= 11, "Retry: " + both);
    assert.equal(moved, 0);
    assert.deepEqual(errors, []);
    console.log(course.name, "play passed");
  } finally {
    await browser.close();
  }
}
