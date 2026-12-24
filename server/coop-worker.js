// Weight Tracker co-op: a tiny Cloudflare Worker that keeps each family's progress cards.
// A family is a secret code; each app PUTs its own card and gets everyone's back.
// Storage: one KV value per family, "g:<code>" -> { <memberId>: card }. Families unused for 180 days expire.
//   PUT    /v1/<code>/<memberId>   body: the member's card (JSON, at most 300 KB) -> { members }
//   GET    /v1/<code>                                                             -> { members }
//   DELETE /v1/<code>/<memberId>   leave the family                               -> { members }
// 📱 The phone page (GET /m) and each person's inbox: what they type on their phone waits here until their PC takes it.
//   POST   /v1/in/<token>          an item (weight, steps or exercise) or a list of up to 20 -> { n }
//   GET    /v1/in/<token>                                                            -> { items }
//   DELETE /v1/in/<token>?upto=<n>&ids=<a,b> the PC has these (by id; those without one, up to n)  -> { items }
//   The token is a secret 32-hex string made by the PC. Inboxes unused for 60 days expire.
//   PUT    /v1/view/<token>        the PC's summary for the phone (route, who's where; at most 30 KB)  -> { ok }
//   GET    /v1/view/<token>                                                          -> the summary, or {}
//   PUT    /v1/ack/<token>         the PC says what it has: { ids, bad: [{ id, why }], at }; GET, for the phone  -> it, or {}
//   DELETE /v1/view|ack/<token>    the phone was stopped in Settings                 -> { ok }
//   KV has no locks: an item sent in the same moment the PC empties the inbox can be lost in here. So the phone keeps
//   each one until it's in the ack (only the PC writes it), and sends it again when it's in neither.
import PHONE from "./phone.html";
const MAX_BODY = 300_000, MAX_MEMBERS = 12, TTL = 180 * 86400;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/") return json({ ok: true, app: "weight-tracker-coop" });
    if (url.pathname === "/m" || url.pathname === "/m/") return new Response(PHONE, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" } });
    if (url.pathname === "/m/manifest.webmanifest") return new Response(JSON.stringify({ name: "Weight Tracker", short_name: "Weight", start_url: "/m", display: "standalone", background_color: "#0e1712", theme_color: "#173a27", icons: [{ src: "/m/icon.svg", sizes: "any", type: "image/svg+xml" }] }), { headers: { "Content-Type": "application/manifest+json" } });
    if (url.pathname === "/m/icon.svg") return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#24603e"/><text x="50" y="68" font-size="56" text-anchor="middle">⚖️</text></svg>`, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "max-age=86400" } });
    const inb = url.pathname.match(/^\/v1\/in\/([a-f0-9]{32})$/);
    if (inb) return inbox(req, env, "in:" + inb[1], url);
    const doc = url.pathname.match(/^\/v1\/(view|ack)\/([a-f0-9]{32})$/);
    if (doc) return keep(req, env, doc[1] + ":" + doc[2]);
    const m = url.pathname.match(/^\/v1\/([A-Za-z0-9-]{12,64})(?:\/([a-f0-9]{8,32}))?$/);
    if (!m) return json({ error: "not found" }, 404);
    const [, code, member] = m, key = "g:" + code;
    const group = async () => (await env.COOP.get(key, "json")) || {};
    if (req.method === "GET" && !member) return json({ members: await group() });
    if (req.method === "PUT" && member) {
      const text = await req.text();
      if (text.length > MAX_BODY) return json({ error: "card too big" }, 413);
      let card; try { card = JSON.parse(text); } catch { return json({ error: "not JSON" }, 400); }
      if (!card || card.app !== "weight-tracker-coop" || card.id !== member) return json({ error: "not a progress card" }, 400);
      const g = await group();
      g[member] = card;
      // a full family: the one not seen for longest makes room
      const ids = Object.keys(g).sort((a, b) => String(g[b].updated).localeCompare(String(g[a].updated)));
      for (const id of ids.slice(MAX_MEMBERS)) delete g[id];
      await env.COOP.put(key, JSON.stringify(g), { expirationTtl: TTL });
      return json({ members: g });
    }
    if (req.method === "DELETE" && member) {
      const g = await group();
      delete g[member];
      if (Object.keys(g).length) await env.COOP.put(key, JSON.stringify(g), { expirationTtl: TTL }); else await env.COOP.delete(key);
      return json({ members: g });
    }
    return json({ error: "method not allowed" }, 405);
  },
};

const IN_MAX = 300, IN_TTL = 60 * 86400;
async function inbox(req, env, key, url) {
  // numbers only go up, also after an inbox expired (the PC skips the ones it has seen): a new one starts at the time in seconds
  const box = (await env.COOP.get(key, "json")) || { next: Math.floor(Date.now() / 1000), items: [] };
  if (req.method === "GET") return json({ items: box.items });
  if (req.method === "POST") {
    const text = await req.text();
    if (text.length > 20000) return json({ error: "too big" }, 413);
    let list; try { list = JSON.parse(text); } catch { return json({ error: "not JSON" }, 400); }
    if (!Array.isArray(list)) list = [list];
    if (!list.length || list.length > 20 || list.some((it) => !it || !["weight", "steps", "exercise"].includes(it.kind) || JSON.stringify(it).length > 2000)) return json({ error: "not an item" }, 400);
    if (box.items.length + list.length > IN_MAX) return json({ error: "inbox full: open the app on your PC" }, 507);
    // the phone sends again what it isn't sure arrived: the same id only counts once, also when the PC has already taken it
    const had = new Set([...(box.ids || []), ...box.items.map((x) => x.id)]);
    const fresh = list.filter((it) => !it.id || (!had.has(it.id) && had.add(it.id)));
    for (const it of fresh) box.items.push({ ...it, n: box.next++, at: new Date().toISOString() });
    if (fresh.length) { box.ids = [...had].filter(Boolean).slice(-100); await env.COOP.put(key, JSON.stringify(box), { expirationTtl: IN_TTL }); }
    return json({ n: box.next - 1 });
  }
  if (req.method === "DELETE") {
    const upto = Number(url.searchParams.get("upto")) || 0, ids = url.searchParams.has("ids") ? new Set(url.searchParams.get("ids").split(",")) : null;
    const left = box.items.filter((x) => (ids && x.id ? !ids.has(x.id) : x.n > upto));
    if (left.length !== box.items.length) { box.items = left; await env.COOP.put(key, JSON.stringify(box), { expirationTtl: IN_TTL }); }
    return json({ items: left });
  }
  return json({ error: "method not allowed" }, 405);
}
// one JSON document written by the PC and read by the phone
async function keep(req, env, key) {
  if (req.method === "GET") return json((await env.COOP.get(key, "json")) || {});
  if (req.method === "DELETE") { await env.COOP.delete(key); return json({ ok: true }); }
  if (req.method !== "PUT") return json({ error: "method not allowed" }, 405);
  const text = await req.text();
  if (text.length > 30000) return json({ error: "too big" }, 413);
  try { JSON.parse(text); } catch { return json({ error: "not JSON" }, 400); }
  await env.COOP.put(key, text, { expirationTtl: IN_TTL });
  return json({ ok: true });
}
