import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const shot = (n) => p.screenshot({ path: "test-output/phone-" + n + ".jpg" });
  await p.goto(process.argv[2] || pathToFileURL("LastWheelStanding.html").href);
  await p.waitForSelector("#start:enabled");
  await shot("menu");
  await p.tap("#garage");
  await p.waitForTimeout(250);
  await shot("garage");
  await p.tap("#cancel");
  await p.tap("#start");
  await p.waitForTimeout(700);
  await shot("race");
  const c = await p.context().newCDPSession(p);
  const buttons = await p.locator("#touch button").evaluateAll((els) =>
    els.map((e, i) => {
      const r = e.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: i + 1 };
    }),
  );
  const touch = (type, touchPoints) =>
    c.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", [buttons[0], buttons[2]]);
  const pressed = () => p.locator("#touch .pressed").allTextContents();
  assert.deepEqual(await pressed(), ["◀", "BRAKE"]);
  await touch("touchMove", [{ ...buttons[1], id: 1 }, buttons[2]]);
  assert.deepEqual(await pressed(), ["▶", "BRAKE"]);
  await touch("touchEnd", []);
  assert.deepEqual(await pressed(), []);
  await p.tap("#pause");
  await p.waitForSelector("#paused:visible");
  const t = await p.innerText("#clock");
  await p.waitForTimeout(350);
  assert.equal(await p.innerText("#clock"), t);
  await p.tap("#resume");
  for (const [width, height] of [
    [390, 844],
    [568, 320],
    [667, 375],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(300);
    if (width !== 667)
      await p.waitForSelector("#paused:visible", { timeout: 3000 });
    if (await p.isVisible("#paused")) await p.tap("#restart");
    await p.waitForTimeout(400);
    await shot(width);
  }
  assert.deepEqual(errors, []);
  console.log("Mobile controls and pause passed");
} finally {
  await b.close();
}
