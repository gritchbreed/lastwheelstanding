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

  // Sliding gives partial steering and returns to the centre when released.
  const steer = () =>
    p.evaluate(() =>
      Number(
        document.querySelector("#slide").style.getPropertyValue("--steer"),
      ),
    );
  const choose = async (mode) => {
    await p.reload();
    await p.waitForSelector("#start:enabled");
    await p.tap('#steering [data-mode="' + mode + '"]');
    await shot("menu-" + mode);
    await p.tap("#start");
    await p.waitForTimeout(500);
    await shot(mode);
  };
  await choose("slide");
  const pad = await p.locator("#slide").boundingBox();
  const y = pad.y + pad.height / 2,
    middle = pad.x + pad.width / 2;
  await touch("touchStart", [{ x: middle, y, id: 1 }]);
  assert.equal(await steer(), 0);
  await touch("touchMove", [{ x: middle + pad.width * 0.2, y, id: 1 }]);
  assert.ok((await steer()) > 0.3 && (await steer()) < 0.7);
  await touch("touchMove", [{ x: 2, y, id: 1 }]);
  // Browsers deliver touch moves with the next frame.
  await p.waitForFunction(
    () =>
      document.querySelector("#slide").style.getPropertyValue("--steer") ===
      "-1.000",
    null,
    { timeout: 3000 },
  );
  await touch("touchEnd", []);
  assert.equal(await steer(), 0);

  // Lower the right edge of a phone held in landscape. In the W3C axes the
  // natural top points left at 90 degrees, so beta rises above zero.
  await choose("tilt");
  const tilt = async (beta, gamma) => {
    await p.evaluate(
      ([beta, gamma]) =>
        dispatchEvent(
          new DeviceOrientationEvent("deviceorientation", { beta, gamma }),
        ),
      [beta, gamma],
    );
    return steer();
  };
  const angle = await p.evaluate(() => screen.orientation.angle);
  const sign = angle === 90 ? 1 : angle === 270 ? -1 : 0;
  if (sign) {
    assert.equal(await tilt(0, -60), 0);
    const partial = await tilt(11 * sign, -60);
    assert.ok(partial > 0.3 && partial < 0.7);
    assert.equal(await tilt(-40 * sign, -60), -1);
  } else {
    assert.equal(await tilt(60, 0), 0);
    assert.ok((await tilt(40, 20)) > 0.3);
    assert.ok((await tilt(40, -20)) < -0.3);
  }
  console.log("Tilt checked at screen angle", angle);
  // Without a sensor the choice falls back to buttons.
  await p.reload();
  await p.waitForSelector("#start:enabled");
  await p.tap('#steering [data-mode="tilt"]');
  await p.waitForFunction(() => document.body.dataset.steer === "buttons");
  assert.match(await p.innerText("#steerNote"), /Using buttons/);
  await p.tap("#start");
  await p.waitForSelector("body.play");

  for (const [width, height] of [
    [390, 844],
    [568, 320],
    [667, 375],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(300);
    if (width < height) {
      // Upright phones only show the prompt. The race waits underneath.
      assert.ok(await p.isVisible("#rotate"));
      const clock = await p.innerText("#clock");
      await p.waitForTimeout(300);
      assert.equal(await p.innerText("#clock"), clock);
      await shot(width);
      continue;
    }
    assert.ok(!(await p.isVisible("#rotate")));
    if (width === 568)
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
