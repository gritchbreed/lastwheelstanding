import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto(pathToFileURL("LastWheelStanding.html").href);
  await p.click("#garage");
  await p.waitForSelector("#bench canvas");
  await p.screenshot({ path: "test-output/settings.jpg" });
  const canvas = p.locator("#bench canvas");
  const initial = await canvas.screenshot();
  const rect = await canvas.boundingBox();
  await p.mouse.move(rect.x + 80, rect.y + 190);
  await p.mouse.down();
  await p.mouse.move(rect.x + 215, rect.y + 198, { steps: 5 });
  await p.mouse.up();
  const rotated = await canvas.screenshot();
  assert.ok(!rotated.equals(initial));
  await p.locator("#spec-diameter").press("Home");
  assert.ok(!(await canvas.screenshot()).equals(rotated));
  await p.click("#defaults");

  assert.equal(await p.locator("#setup input").count(), 17);
  await p.locator("#spec-wheelbase").press("End");
  assert.ok(await p.isDisabled("#apply"));
  await p.click("#defaults");
  await p.locator("#spec-mass").press("End");
  await p.click("#apply");
  await p.reload();
  await p.click("#garage");
  assert.equal(await p.inputValue("#spec-mass"), "200");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "test-output/spec-mobile.jpg" });
  await p.click("#defaults");
  await p.click("#apply");
  // Older saved karts keep the drag which their width used to cause.
  await p.evaluate(() => {
    const old = JSON.parse(localStorage.getItem("boxcart.spec.v1"));
    for (const key of ["drag", "rolling", "brakeLife"]) delete old[key];
    localStorage.setItem(
      "boxcart.spec.v1",
      JSON.stringify({ ...old, width: 2.97, mass: 150, grip: 120 }),
    );
  });
  await p.reload();
  await p.click("#garage");
  assert.equal(await p.inputValue("#spec-mass"), "150");
  assert.equal(await p.inputValue("#spec-drag"), "110");
  // The former grip value becomes a wider tire.
  assert.equal(await p.inputValue("#spec-tireWidth"), "0.29");
  assert.equal(await p.inputValue("#spec-brakeLife"), "100");
  await p.click("#defaults");
  await p.click("#apply");
  // The steering assist is on at first and the choice is remembered.
  assert.equal(await p.innerText("#assist"), "ASSIST ON");
  await p.click("#assist");
  await p.reload();
  await p.waitForSelector("#start:enabled");
  assert.equal(await p.innerText("#assist"), "ASSIST OFF");
  assert.equal(await p.getAttribute("#assist", "aria-pressed"), "false");
  await p.click("#start");
  await p.waitForSelector("body.play");
  assert.deepEqual(errors, []);
  console.log("Workshop rotation, tire preview, settings and start OK");
} finally {
  await browser.close();
}
