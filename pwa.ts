/// <reference types="vite/client" />
// Only the hosted build has a manifest. Downloaded single-file copies and the
// development server run without a service worker.
if (
  import.meta.env.PROD &&
  isSecureContext &&
  "serviceWorker" in navigator &&
  document.querySelector('link[rel="manifest"]')
) {
  const setup = () => {
    const version = document.querySelector<HTMLMetaElement>(
      'meta[name="version"]',
    )!.content;
    const prefix = "last-wheel-standing-";
    let replaced = false;
    // A new worker saves its own copy and deletes older ones, so finding only
    // other versions means that this page is outdated.
    const outdated = async () => {
      const saved = (await caches.keys()).filter((k) => k.startsWith(prefix));
      return saved.length > 0 && !saved.includes(prefix + version);
    };
    // Never interrupt a race or an open dialog. A result stays on screen until
    // the player leaves the app and comes back.
    const refresh = async (returning: boolean) => {
      if (!replaced || !(await outdated())) return;
      const state = document.body.className;
      if (
        !document.querySelector("dialog[open]") &&
        (state === "" || (returning && state === "end"))
      )
        location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", async () => {
      // This event can come before the worker has finished its cleanup.
      const worker = navigator.serviceWorker.controller;
      while (worker && !["activated", "redundant"].includes(worker.state))
        await new Promise((resolve) =>
          worker.addEventListener("statechange", resolve, { once: true }),
        );
      replaced = true;
      refresh(false);
    });
    document.addEventListener("close", () => refresh(false), true);
    navigator.serviceWorker
      .register("sw.js")
      .then((registration) => {
        // A home screen app often resumes without loading the page again.
        document.addEventListener("visibilitychange", () => {
          if (document.hidden) return;
          refresh(true);
          registration.update().catch(() => {});
        });
      })
      .catch((error) => {
        console.warn("Offline play is not available", error);
      });
  };
  if (document.readyState === "complete") setup();
  else addEventListener("load", setup);
}
export {};
