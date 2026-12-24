import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("test-output", { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 570 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 600));
  });
  await p.goto(process.argv[2] || pathToFileURL("docs/index.html").href);
  await p.waitForSelector("#start:enabled", { timeout: 12000 });
  for (const name of ["Classic", "Cardboard", "Comic", "Sketch"]) {
    await p.getByRole("button", { name, exact: true }).click();
    await p.waitForTimeout(250);
    assert.equal(await p.getAttribute("body", "data-art"), name);
    await p.screenshot({ path: "test-output/" + name + ".jpg", quality: 93 });
  }
  await p.reload();
  await p.waitForSelector("#start:enabled");
  assert.equal(await p.getAttribute("body", "data-art"), "Sketch");
  await p.getByRole("button", { name: "Cardboard", exact: true }).click();
  await p.setViewportSize({ width: 1200, height: 730 });
  await p.screenshot({ path: "test-output/desk.jpg" });
  await p.click("#start");
  await p.waitForTimeout(850);
  await p.screenshot({ path: "test-output/driving.jpg" });
  assert.deepEqual(errors, []);
  console.log("Four art styles, saved choice and start passed");
} finally {
  await browser.close();
}
