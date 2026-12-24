/// <reference types="vite/client" />
// Only the hosted build has a manifest. Downloaded single-file copies and the
// development server run without a service worker.
if (
  import.meta.env.PROD &&
  isSecureContext &&
  "serviceWorker" in navigator &&
  document.querySelector('link[rel="manifest"]')
)
  addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((error) => {
      console.warn("Offline play is not available", error);
    });
  });
export {};
