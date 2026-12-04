
const CACHE_NAME = "hisab-v8";

const APP_SHELL = [
  new URL("./index.html", self.registration.scope).href,
  new URL("./manifest.webmanifest", self.registration.scope).href,
  new URL("./icon.svg", self.registration.scope).href
];

// تثبيت النسخة الجديدة وتجهيز ملفاتها دون تفعيلها فوراً
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(APP_SHELL);
    })
  );
});

// انتظار موافقة المستخدم على التحديث
self.addEventListener("message", event => {
  if (event.data === "SKIP" || event.data === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// التفعيل بعد موافقة المستخدم
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key =>
            key.startsWith("hisab-v") && key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// استخدام الملفات المخزنة أولاً للحفاظ على النسخة الحالية
self.addEventListener("fetch", event => {
  const request = event.request;

  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== self.location.origin
  ) {
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();

          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, copy);
          });
        }

        return response;
      }).catch(() => {
        if (request.mode === "navigate") {
          return caches.match(
            new URL("./index.html", self.registration.scope).href
          );
        }

        return Response.error();
      });
    })
  );
});
