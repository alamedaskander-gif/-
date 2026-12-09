
const C = "hisab-shell";
const SW_VERSION = "9.0.7";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

const clean = r => r && r.redirected
  ? new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers })
  : r;

async function fetchShell() {
  const stagingName = C + "-staging";
  await caches.delete(stagingName);
  const staging = await caches.open(stagingName);

  try {
    for (const url of SHELL) {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error("Failed to fetch " + url + ": " + response.status);
      await staging.put(url, clean(response));
    }

    const active = await caches.open(C);
    for (const request of await active.keys()) await active.delete(request);
    for (const request of await staging.keys()) {
      const response = await staging.match(request);
      if (response) await active.put(request, response);
    }
    await caches.delete(stagingName);
    return true;
  } catch (error) {
    await caches.delete(stagingName);
    throw error;
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(C);
    const existing = await cache.keys();
    if (existing.length === 0) {
      try {
        await fetchShell();
      } catch (error) {
        console.error("Initial app cache failed:", error);
      }
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith("hisab-") && name !== C)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  const data = event.data;

  if (data && data.type === "GET_VERSION") {
    const port = event.ports && event.ports[0];
    if (port) port.postMessage({ version: SW_VERSION });
    return;
  }

  if (data && data.type === "SKIP_WAITING") {
    event.waitUntil((async () => {
      try {
        await fetchShell();
        await self.skipWaiting();
      } catch (error) {
        console.error("Approved update failed:", error);
        const clients = await self.clients.matchAll();
        for (const client of clients) client.postMessage("UPDATE_FAILED");
      }
    })());
  }
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin || url.search) return;

  const isShell = request.mode === "navigate" || SHELL.some(path =>
    new URL(path, self.location.href).href === url.href
  );

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return clean(cached);

    try {
      const response = await fetch(request);
      if (response.ok && isShell) {
        const cache = await caches.open(C);
        await cache.put(request, clean(response.clone()));
      }
      return response;
    } catch (error) {
      if (request.mode === "navigate") {
        const fallback = await caches.match("./index.html");
        if (fallback) return clean(fallback);
      }
      throw error;
    }
  })());
});
