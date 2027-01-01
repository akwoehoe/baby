// Baby Power-Up – zorgt dat de app ook zonder bereik opent.
// Haalt altijd eerst de nieuwste versie op; lukt dat niet (snel genoeg), dan komt de bewaarde versie.
const CACHE = "baby-v51";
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

// Meldingen met de app dicht. De pushdienst stuurt alleen een seintje zonder inhoud; de tekst haalt de app zelf op bij de worker.
const cfg = async () => { try { const c = await caches.open("bp-cfg"), r = await c.match("/__bp_cfg"); return r ? await r.json() : null; } catch { return null; } };
const seenGet = async () => { try { const c = await caches.open("bp-cfg"), r = await c.match("/__bp_seen"); return r ? await r.json() : []; } catch { return []; } };
const seenSet = async (a) => { try { const c = await caches.open("bp-cfg"); await c.put("/__bp_seen", new Response(JSON.stringify(a.slice(-40)), { headers: { "Content-Type": "application/json" } })); } catch {} };
self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    let msgs = [];
    try {
      const c = await cfg();
      if (c) { const r = await fetch(c.api + "/push/" + c.code + "/msg/" + c.dev, { cache: "no-store" }); if (r.ok) msgs = (await r.json()).msgs || []; }
    } catch {}
    const seen = await seenGet(), fresh = msgs.filter((m) => !seen.includes(m.tag + ":" + m.at));
    const opt = (m, again) => ({ body: m.body || "", tag: m.tag || "baby", renotify: again, icon: "icon-192.png", badge: "icon-192.png", vibrate: again ? [300, 150, 300, 150, 300] : [] });
    if (fresh.length) {
      await seenSet(seen.concat(fresh.map((m) => m.tag + ":" + m.at)));
      for (const m of fresh) await self.registration.showNotification(m.title || "Baby Power-Up", opt(m, true));
    } else if (msgs.length) {
      // Hetzelfde seintje kwam twee keer: de melding die er al staat blijft staan, zonder opnieuw geluid.
      const m = msgs[msgs.length - 1]; await self.registration.showNotification(m.title || "Baby Power-Up", { ...opt(m, false), silent: true });
    } else {
      await self.registration.showNotification("Baby Power-Up", opt({ body: "Er staat een herinnering klaar. Open de app.", tag: "baby" }, true));
    }
  })());
});
// Tik op een melding: de app opent op de pagina waar de melding over gaat (medicatie, kolven, uitkoken, moedermelk).
// De bestemming wordt bewaard voor een app die nog moet opstarten, en doorgegeven aan een app die al open is.
const pageOf = (tag) => (/^(med|feed)/.test(tag) ? "med" : /^(kolf|ktimer)/.test(tag) ? "kolf" : tag === "uitkook" ? "uk" : tag === "melk" ? "melk" : "");
self.addEventListener("notificationclick", (e) => {
  const go = pageOf(e.notification.tag || "");
  e.notification.close();
  e.waitUntil((async () => {
    if (go) { try { const c = await caches.open("bp-cfg"); await c.put("/__bp_goto", new Response(JSON.stringify({ go, at: Date.now() }), { headers: { "Content-Type": "application/json" } })); } catch {} }
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) if ("focus" in c) { let w = c; try { w = (await c.focus()) || c; } catch {} try { if (go) w.postMessage({ type: "bp-goto", go }); } catch {} return; }
    if (self.clients.openWindow) return self.clients.openWindow(self.registration.scope);
  })());
});
