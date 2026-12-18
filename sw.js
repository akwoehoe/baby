// Baby Power-Up – zorgt dat de app ook zonder bereik opent.
// Haalt altijd eerst de nieuwste versie op; lukt dat niet (snel genoeg), dan komt de bewaarde versie.
const CACHE = "baby-v12";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin;
  const font = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!own && !font) return; // de lijst zelf (Cloudflare Worker) gaat nooit via de cache
  const fresh = fetch(req).then((res) => {
    if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  });
  const cached = () => caches.match(req, { ignoreSearch: true });
  const slow = new Promise((resolve) => setTimeout(resolve, 3500)).then(cached);
  e.respondWith(
    Promise.race([fresh.catch(() => null), slow]).then((r) => r || cached()).then((r) => r || fresh).catch(() => Response.error())
  );
});
