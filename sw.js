
const C = "hisab-v6";

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(C).then(cache =>
      cache.addAll([
        "./",
        "./index.html",
        "./manifest.webmanifest",
        "./icon.svg"
      ])
    ).catch(error => {
      console.error("Cache installation error:", error);
    })
  );
});

self.addEventListener("message", event => {
  if (event.data === "SKIP") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== C)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== location.origin
  ) {
    return;
  }

  event.respondWith(
    fetch(request).then(response => {
      const copy = response.clone();

      caches.open(C).then(cache => {
        cache.put(request, copy);
      });

      return response;
    }).catch(() =>
      caches.match(request).then(cached =>
        cached || caches.match("./index.html")
      )
    )
  );
});
