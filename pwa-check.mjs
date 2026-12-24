import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
// Serve docs below a folder, matching the GitHub Pages address.
const base = "/lastwheelstanding/";
const types = {
  html: "text/html",
  js: "text/javascript",
  png: "image/png",
  webmanifest: "application/manifest+json",
};
const server = createServer((req, res) => {
  const name = req.url.split("?")[0].slice(base.length) || "index.html";
  const file = new URL("docs/" + name, import.meta.url);
  if (!req.url.startsWith(base) || !/^[\w.-]+$/.test(name) || !existsSync(file))
    return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": types[name.split(".").pop()] });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port + base;
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // A cache from another project on the same origin must survive.
  await page.goto(url + "manifest.webmanifest");
  await page.goto(url);
  await page.evaluate(async () => {
    await caches.open("another-project");
    await caches.open("last-wheel-standing-old");
  });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const manifest = await (await fetch(url + "manifest.webmanifest")).json();
  assert.equal(manifest.orientation, "landscape");
  for (const icon of manifest.icons) {
    const png = Buffer.from(await (await fetch(url + icon.src)).arrayBuffer());
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), icon.sizes);
  }
  assert.doesNotMatch(readFileSync("docs/sw.js", "utf8"), /__VERSION__/);
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send(
    "Page.getInstallabilityErrors",
  );
  // Incognito test profiles cannot install apps. Nothing else may be wrong.
  assert.deepEqual(
    installabilityErrors.filter((e) => e.errorId !== "in-incognito"),
    [],
  );

  // Stop the server as well, so no request can reach the network.
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector("#start:enabled", { timeout: 15000 });
  await page.click("#start");
  await page.waitForSelector("body.play");
  assert.ok(
    (await page.evaluate(() => caches.keys())).includes("another-project"),
  );
  assert.deepEqual(errors, []);
  console.log("Install data, offline start and cache scope passed");
} finally {
  await browser.close();
  server.close();
}
