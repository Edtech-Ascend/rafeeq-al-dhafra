// Rafeeq service worker: works offline for screens already visited.
const VERSION = "rafeeq-v3";
const SHELL = ["/", "/map", "/bookings", "/sos", "/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL).catch(() => undefined)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // live data and streams: never cache

  // Pages: try the network first, fall back to the last saved copy.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("/"))),
    );
    return;
  }

  // Built files and images: serve from cache, refresh in the background.
  if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        });
        return hit || net;
      }),
    );
  }
});

// Phone notifications: the push carries no text, so ask the site what is new.
self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (wins.some((w) => w.focused)) return; // the person is looking at Rafeeq already
      const r = await fetch("/api/unread", { credentials: "include" }).then((x) => x.json()).catch(() => null);
      if (r && r.n === 0) return;
      await self.registration.showNotification((r && r.title) || "Rafeeq", {
        body: (r && r.body) || "",
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: "chat",
        renotify: true,
        data: { url: "/chat" },
      });
      if (r && self.navigator.setAppBadge) self.navigator.setAppBadge(r.n).catch(() => undefined);
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const win = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (win) {
        await win.focus();
        return win.navigate("/chat").catch(() => undefined);
      }
      return self.clients.openWindow("/chat");
    })(),
  );
});
