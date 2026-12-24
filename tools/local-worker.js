// The co-op service (server/coop-worker.js) running on this PC, with its data in memory: to test the phone page and
// walking together with nothing reaching the real one. The smoke test uses it; by hand:
//   node tools/local-worker.js 8787     then run the app with WT_COOP_SERVER=http://127.0.0.1:8787
const http = require("http"), fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "..", "server");

async function start(port) {
  const page = fs.readFileSync(path.join(DIR, "phone.html"), "utf8");
  const src = fs.readFileSync(path.join(DIR, "coop-worker.js"), "utf8").replace(/^import PHONE from .*$/m, `const PHONE = ${JSON.stringify(page)};`);
  const worker = (await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"))).default;
  const kv = new Map();
  const env = { COOP: {
    get: async (k, type) => { const v = kv.get(k); return v == null ? null : type === "json" ? JSON.parse(v) : v; },
    put: async (k, v) => { kv.set(k, String(v)); },
    delete: async k => { kv.delete(k); },
  } };
  const server = http.createServer(async (req, res) => {
    const parts = []; for await (const c of req) parts.push(c);
    const body = Buffer.concat(parts);
    const r = await worker.fetch(new Request(`http://127.0.0.1:${port}${req.url}`, { method: req.method, headers: /** @type {any} */ (req.headers), body: body.length ? body : undefined }), env);
    res.writeHead(r.status, /** @type {any} */ (Object.fromEntries(r.headers.entries()))); res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((ok, no) => { server.once("error", no); server.listen(port, "127.0.0.1", () => ok(null)); });
  return { url: `http://127.0.0.1:${/** @type {import("net").AddressInfo} */ (server.address()).port}`, kv, close: () => new Promise(r => { server.close(r); server.closeAllConnections?.(); }) };
}
module.exports = { start };
if (require.main === module) start(+process.argv[2] || 8787).then(s => console.log("co-op service on " + s.url));
