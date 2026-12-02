/**
 * Baby Power-Up! — sync-worker (Cloudflare Workers + KV)
 *
 * Zelfde opzet als Boodschappen: elke lijst heeft een code in de link (#baby=<code>);
 * de code is het "wachtwoord". Routes:
 *   GET  /l/<code>   -> opgeslagen lijst (of leeg)
 *   POST /l/<code>   -> voegt de meegestuurde lijst samen met de opgeslagen lijst
 *                       (per record wint de nieuwste `upd`) en geeft het resultaat terug
 *
 * Binding: BABY_KV (KV-namespace). Optioneel: ALLOWED_ORIGIN.
 */
const COLL = ['items', 'tips', 'sits', 'notes', 'checks'];
const MAX_BYTES = 1_000_000, MAX_RECORDS = 5000;

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    };
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!env.BABY_KV) return json({ error: 'KV-namespace BABY_KV ontbreekt' }, 500);

    const m = new URL(request.url).pathname.match(/^\/l\/([a-z0-9]{8,40})$/i);
    if (!m) return json({ error: 'not found' }, 404);
    const key = 'l:' + m[1].toLowerCase();
    const stored = (await env.BABY_KV.get(key, 'json')) || empty();

    if (request.method === 'GET') return json(stored);
    if (request.method === 'POST') {
      const text = await request.text();
      if (text.length > MAX_BYTES) return json({ error: 'te groot' }, 413);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'ongeldige JSON' }, 400); }
      const merged = merge(stored, clean(body));
      await env.BABY_KV.put(key, JSON.stringify(merged));
      return json(merged);
    }
    return json({ error: 'method not allowed' }, 405);
  },
};

const empty = () => ({ items: {}, tips: {}, sits: {}, notes: {}, checks: {}, meta: {} });

function clean(b) {
  const out = empty();
  if (!b || typeof b !== 'object') return out;
  for (const k of COLL) {
    let n = 0;
    for (const [id, r] of Object.entries(b[k] && typeof b[k] === 'object' ? b[k] : {})) {
      if (++n > MAX_RECORDS) break;
      if (r && typeof r === 'object' && typeof r.id === 'string' && typeof r.upd === 'number') out[k][id] = r;
    }
  }
  const m = b.meta && typeof b.meta === 'object' ? b.meta : {};
  out.meta = { due: typeof m.due === 'string' ? m.due.slice(0, 10) : '', dueUpd: typeof m.dueUpd === 'number' ? m.dueUpd : 0 };
  return out;
}

function merge(a, b) {
  const out = empty();
  for (const k of COLL) {
    out[k] = { ...(a[k] || {}) };
    for (const [id, r] of Object.entries(b[k] || {})) {
      const l = out[k][id];
      if (!l || (r.upd || 0) > (l.upd || 0)) out[k][id] = r;
    }
  }
  out.meta = { ...(a.meta || {}) };
  if ((b.meta?.dueUpd || 0) > (out.meta.dueUpd || 0)) out.meta = { ...b.meta };
  return out;
}
