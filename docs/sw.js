// standalone.mjs replaces the version with a hash of the published files.
const prefix = "last-wheel-standing-";
const cacheName = prefix + "8dd6b4c4d8e3";
const files = [
  "./",
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      // Skip the HTTP cache so a new version never stores the old page.
      .then((cache) =>
        cache.addAll(files.map((url) => new Request(url, { cache: "reload" }))),
      )
      .then(() => self.skipWaiting()),
  );
});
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
