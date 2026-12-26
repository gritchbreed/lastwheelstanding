import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  // Repeated slow wall scrapes no longer destroy a kart. Zigzag at speed.
  await p.addInitScript(() => {
    // Lines disappear quickly, so note them as they are added.
    window.gains = [];
    addEventListener("DOMContentLoaded", () =>
      new MutationObserver((changes) => {
        for (const c of changes)
          for (const line of c.addedNodes) window.gains.push(line.textContent);
      }).observe(document.querySelector("#gains"), { childList: true }),
    );
    const frame = requestAnimationFrame.bind(window);
    let t = performance.now(),
      previous = "";
    window.requestAnimationFrame = (cb) =>
      frame(() => {
        const clock = document.querySelector("#clock")?.textContent;
        if (
          clock &&
          previous !== clock &&
          document.body.classList.contains("play")
        ) {
          previous = clock;
          const [m, s] = clock.split(":").map(Number);
          const i = Math.round((60 * m + s) * 10);
          const left = Math.floor(i / 12) % 2 === 0;
          for (const code of ["ArrowLeft", "ArrowRight"])
            dispatchEvent(
              new KeyboardEvent(
                (code === "ArrowLeft") === left ? "keydown" : "keyup",
                { code },
              ),
            );
        }
        cb((t += 101));
      });
  });
  await p.goto(pathToFileURL("LastWheelStanding.html").href);
  await p.click("#mode");
  // Walls slow a wreck, so the standard frame can survive on its last wheel.
  await p.click("#garage");
  await p.locator("#spec-durability").press("Home");
  await p.locator("#spec-mass").press("End");
  await p.click("#apply");
  await p.click("#start");

  await p.waitForFunction(
    () => document.querySelector("#wheels").textContent === "3 / 4",
    null,
    { timeout: 90000 },
  );
  await p.screenshot({ path: "test-output/wreck.jpg" });
  const gains = () => p.evaluate(() => window.gains);
  assert.ok((await gains()).includes("+300WHEEL LOST"));
  // Without the lines in the middle, the last one shows at the right.
  await p.keyboard.press("p");
  assert.equal(await p.locator("#gains div").count(), 0);
  const seen = (await gains()).length;
  // The bare frame slides on after the last wheel.
  const left = () =>
    p.evaluate(() =>
      parseInt(document.querySelector("#remaining").textContent),
    );
  await p.waitForFunction(
    () => /SLIDING/.test(document.querySelector("#notice").textContent),
    null,
    { timeout: 60000, polling: 10 },
  );
  assert.equal(await p.innerText("#wheels"), "0 / 4");
  const from = await left();
  await p.screenshot({ path: "test-output/slide.jpg" });
  await p.waitForSelector("#result:visible", { timeout: 60000 });
  assert.ok((await left()) < from);
  assert.doesNotMatch(await p.innerText("#result"), /Total destruction/);

  await p.waitForTimeout(850);
  await p.screenshot({ path: "test-output/over.jpg" });
  assert.match(await p.innerText("#result"), /GAME OVER/);
  assert.equal(await p.innerText("#wheels"), "0 / 4");
  assert.equal((await gains()).length, seen);
  assert.equal(await p.innerText("#menu .points"), "POINTS OFF");
  await p.reload();
  await p.waitForSelector("#start:enabled");
  assert.equal(await p.innerText("#menu .points"), "POINTS OFF");
  await p.click("#menu .points");
  assert.equal(await p.innerText("#menu .points"), "POINTS ON");
  await p.click("#start");
  await p.waitForFunction(
    () => document.querySelector("#wheels").textContent === "4 / 4",
  );
  assert.equal(await p.innerText("#body"), "100%");
  assert.deepEqual(errors, []);
  console.log("Wheel loss, game over and restart passed");
} finally {
  await browser.close();
}
