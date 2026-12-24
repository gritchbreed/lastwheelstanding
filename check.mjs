import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 640 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let t = performance.now();
    window.requestAnimationFrame = (cb) => raf(() => cb((t += 101)));
  });
  await page.goto(pathToFileURL("LastWheelStanding.html").href);
  await page.waitForSelector("#start:enabled", { timeout: 9000 });
  await page.screenshot({ path: "test-output/start.jpg" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-output/mobile.jpg" });
  await page.setViewportSize({ width: 640, height: 360 });
  // Force brake wear before the extended course ends.
  await page.click("#garage");
  await page.locator("#spec-durability").press("End");
  await page.locator("#spec-braking").press("Home");
  await page.click("#apply");
  await page.click("#start");
  await page.evaluate(() => {
    function drive() {
      const broken = document.querySelector("#brake").textContent === "BROKEN";
      const slow = Number(document.querySelector("strong").textContent) < 50;
      window.dispatchEvent(
        new KeyboardEvent(slow && !broken ? "keyup" : "keydown", {
          code: "Space",
          repeat: true,
        }),
      );
      if (!broken) requestAnimationFrame(drive);
    }
    drive();
  });
  await page.waitForFunction(
    () => document.querySelector("#brake").textContent === "BROKEN",
    null,
    { timeout: 180000 },
  );
  console.log("Broken brake", await page.innerText("body"));
  await page.waitForSelector("#result:visible", { timeout: 120000 });
  console.log(await page.innerText("#result"));
  await page.keyboard.up("Space");
  await page.keyboard.press("r");
  await page.waitForFunction(
    () => document.querySelector("#brake").textContent === "100%",
  );
  assert.equal(await page.innerText("#body"), "100%");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
