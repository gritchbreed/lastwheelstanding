// standalone.mjs replaces the version with a hash of the published files.
const prefix = "last-wheel-standing-";
const version = "6e5273c2eab1";
const cacheName = prefix + version;
const files = [
  "./",
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
];

async function install() {
  // Skip the HTTP cache so a new version never stores the old page.
  const fresh = (url) => new Request(url, { cache: "reload" });
  // During a release the server may still send the old page. Stop here then,
  // and the browser tries again at the next update check.
  const html = await (await fetch(fresh("./"))).text();
  if (!html.includes('name="version" content="' + version + '"'))
    throw new Error("The page does not match this version yet");
  const cache = await caches.open(cacheName);
  await cache.addAll(files.slice(1).map(fresh));
  await cache.put(
    "./",
    new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    }),
  );
  await self.skipWaiting();
}
self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // Other projects on the same github.io origin share this storage.
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(prefix) && key !== cacheName)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Prefer the latest page so testers do not play an old build. Fall back to the
// saved copy when offline or when the network takes longer than three seconds.
async function page(request) {
  const saved = await (await caches.open(cacheName)).match("./");
  const live = fetch(request, { cache: "no-cache" });
  if (!saved) return live;
  live.catch(() => {});
  const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
  try {
    const response = await Promise.race([live, timeout]);
    return response?.ok ? response : saved;
  } catch {
    return saved;
  }
}
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (
    request.method !== "GET" ||
    !request.url.startsWith(self.registration.scope)
  )
    return;
  event.respondWith(
    request.mode === "navigate"
      ? page(request)
      : caches
          .open(cacheName)
          .then((cache) => cache.match(request))
          .then((saved) => saved ?? fetch(request)),
  );
});
