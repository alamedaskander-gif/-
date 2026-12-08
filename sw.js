
const CACHE_NAME = "hisab-v9.1.0";
const OLD_CACHE_NAMES = ["hisab-v9.0.9" ,"hisab-v9.0.8" ,"hisab-v9.0.7", "hisab-v9.0.6", "hisab-v9.0.5", "hisab-v9.0.4", "hisab-v9.0.3", "hisab-v9.0.2" ,"hisab-v9.0.1" ,"hisab-v9.0.0", "hisab-v8", "hisab-v7"];

const APP_SHELL = [
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      const requests = APP_SHELL.map(path =>
        new Request(new URL(path, self.registration.scope), {
          cache: "reload"
        })
      );

      await cache.addAll(requests);
    })
  );
});

// لا يتم تفعيل النسخة الجديدة إلا بطلب صريح من المستخدم.
self.addEventListener("message", event => {
  if (
    event.data === "SKIP" ||
    event.data === "SKIP_WAITING"
  ) {
    self.skipWaiting();
  }
});

self.addEventListener("activate", event => {
  event.waitUntil(
    Promise.all(
      OLD_CACHE_NAMES.map(name => caches.delete(name))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  const scopeURL = new URL(self.registration.scope);

  if (!url.pathname.startsWith(scopeURL.pathname)) return;

  // صفحات الموقع: استخدم النسخة المخزنة حتى يوافق المستخدم على التحديث.
  if (request.mode === "navigate") {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        const indexURL = new URL(
          "./index.html",
          self.registration.scope
        );

        const cachedPage = await cache.match(indexURL);

        if (cachedPage) return cachedPage;

        return fetch(request);
      })
    );

    return;
  }

  // الملفات الأخرى: المخزّن أولاً، ثم الشبكة عند عدم وجود نسخة.
  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(request);

      if (cached) return cached;

      const response = await fetch(request);

      if (response.ok && response.type === "basic") {
        await cache.put(request, response.clone());
      }

      return response;
    })
  );
});
