// Weight Tracker co-op: a tiny Cloudflare Worker that keeps each family's progress cards.
// A family is a secret code; each app PUTs its own card and gets everyone's back.
// Storage: one KV value per family, "g:<code>" -> { <memberId>: card }. Families unused for 180 days expire.
//   PUT    /v1/<code>/<memberId>   body: the member's card (JSON, at most 300 KB) -> { members }
//   GET    /v1/<code>                                                             -> { members }
//   DELETE /v1/<code>/<memberId>   leave the family                               -> { members }
const MAX_BODY = 300_000, MAX_MEMBERS = 12, TTL = 180 * 86400;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/") return json({ ok: true, app: "weight-tracker-coop" });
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
