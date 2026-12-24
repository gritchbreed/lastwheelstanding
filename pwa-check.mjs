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
const built = readFileSync("docs/sw.js", "utf8").match(
  /const version = "(\w+)"/,
)[1];
// Pretend to publish other versions by changing the stamp.
const live = { page: built, worker: built };
const server = createServer((req, res) => {
  const name = req.url.split("?")[0].slice(base.length) || "index.html";
  const file = new URL("docs/" + name, import.meta.url);
  if (!req.url.startsWith(base) || !/^[\w.-]+$/.test(name) || !existsSync(file))
    return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": types[name.split(".").pop()] });
  const version =
    name === "index.html" ? live.page : name === "sw.js" ? live.worker : null;
  res.end(
    version
      ? readFileSync(file, "utf8").replace(
          '"' + built + '"',
          () => '"' + version + '"',
        )
      : readFileSync(file),
  );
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
  await page.evaluate(async () => {
    await caches.open("another-project");
    await caches.open("last-wheel-standing-old");
  });
  await page.goto(url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const manifest = await (await fetch(url + "manifest.webmanifest")).json();
  assert.equal(manifest.orientation, "landscape");
  for (const icon of manifest.icons) {
    const png = Buffer.from(await (await fetch(url + icon.src)).arrayBuffer());
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), icon.sizes);
  }
  assert.match(built, /^[0-9a-f]{12}$/);
  assert.ok(readFileSync("docs/index.html", "utf8").includes(built));
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send(
    "Page.getInstallabilityErrors",
  );
  // Incognito test profiles cannot install apps. Nothing else may be wrong.
  assert.deepEqual(
    installabilityErrors.filter((e) => e.errorId !== "in-incognito"),
    [],
  );

  const shown = () =>
    page.evaluate(() => document.querySelector('meta[name="version"]').content);
  const cached = () =>
    page.evaluate(async () =>
      (await caches.keys()).filter((k) => k.startsWith("last-wheel-standing-")),
    );
  const resume = () =>
    page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const showing = (version) =>
    page.waitForFunction(
      (v) => document.querySelector('meta[name="version"]')?.content === v,
      version,
    );
  // waitForFunction does not wait for asynchronous conditions.
  const stored = async (version) => {
    const end = Date.now() + 15000;
    while ((await cached()).join() !== "last-wheel-standing-" + version) {
      assert.ok(Date.now() < end, version + " was not stored");
      await page.waitForTimeout(100);
    }
  };
  assert.equal(await shown(), built);
  await stored(built);
  // The title screen reloads by itself when the app resumes after a release.
  live.page = live.worker = "release2";
  await page.waitForSelector("#start:enabled");
  await resume();
  await showing("release2");
  await stored("release2");
  // A race is never interrupted. The result screen updates on the next return.
  await page.waitForSelector("#start:enabled", { timeout: 15000 });
  await page.click("#start");
  await page.waitForSelector("body.play");
  live.page = live.worker = "release3";
  await resume();
  await stored("release3");
  await resume();
  await page.waitForTimeout(500);
  assert.equal(await shown(), "release2");
  await page.evaluate(() => (document.body.className = "end"));
  await resume();
  await showing("release3");
  // A worker must not store a page from a different version.
  live.worker = "release4";
  await page.waitForSelector("#start:enabled", { timeout: 15000 });
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const failed = new Promise((resolve) =>
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker.addEventListener("statechange", () => resolve(worker.state));
      }),
    );
    await registration.update().catch(() => {});
    if ((await failed) !== "redundant") throw new Error("Mismatch accepted");
  });
  assert.deepEqual(await cached(), ["last-wheel-standing-release3"]);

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
  console.log("Install data, updates, offline start and cache scope passed");
} finally {
  await browser.close();
  server.close();
}
