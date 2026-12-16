// The coach's voice: Paradee 1.3 (an 8M-parameter model distilled from Kokoro-82M, Apache-2.0,
// github.com/sahilmahendrakar/paradee), run locally with onnxruntime-node. Lives in its own utility
// process so the window never stalls while it speaks. The model (8.5 MB) downloads once into the
// data folder, pinned to one commit and checked by its SHA-256.
const port = process.parentPort;
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const REPO = "https://huggingface.co/sahilmahendrakar/Paradee-8M-v1.3/resolve/b569f5efb789af5ba643a44af348427242ceb784/";
const FILES = [
  ["onnx/paradee_int8.onnx", "f68ed87562d040693dd0dd34e99c11b35ca24294e2149b840503bd1f25a2199f", 8462503],
  ["config.json", "021428dbdf35d2cc1d25f66e012ca2fef0439326eb3d60bea79955e223fdd713", 0],
];
const VOICES = ["af_heart", "bf_isabella", "am_puck", "bm_fable", "hf_alpha", "hm_omega", "ff_siwis", "em_alex"];
const RATE = 24000, MAX = 510;
let ttsP = null, current = 0;

const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
async function fetchFile(dir, [name, hash], got) {
  const file = path.join(dir, name);
  if (fs.existsSync(file) && sha(fs.readFileSync(file)) === hash) return file;
  const r = await fetch(REPO + name, { headers: { "User-Agent": "WeightTracker" } });
  if (!r.ok) throw new Error("download failed (" + r.status + ")");
  const parts = [];
  for await (const c of r.body) { parts.push(c); got(c.length); }
  const b = Buffer.concat(parts);
  if (sha(b) !== hash) throw new Error("the downloaded voice file is damaged");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".part", b); fs.renameSync(file + ".part", file);
  return file;
}
function load(cacheDir) {
  if (ttsP) return ttsP;
  ttsP = (async () => {
    const dir = path.join(cacheDir, "paradee-1.3"), total = FILES[0][2];
    // the old Kokoro voice (about 160 MB) is no longer used
    fs.rm(path.join(cacheDir, "onnx-community"), { recursive: true, force: true }, () => {});
    let done = 0, shown = -1;
    const got = (n) => { done += n; const p = Math.min(100, Math.round(done / total * 100)); if (p !== shown) { shown = p; port.postMessage({ type: "status", state: "downloading", percent: p }); } };
    const [model, config] = [await fetchFile(dir, FILES[0], got), await fetchFile(dir, FILES[1], () => {})];
    const ort = require("onnxruntime-node");
    const session = await ort.InferenceSession.create(model, { intraOpNumThreads: 2, interOpNumThreads: 1 });
    const vocab = JSON.parse(fs.readFileSync(config, "utf8")).vocab;
    port.postMessage({ type: "status", state: "ready" });
    return { ort, session, vocab };
  })();
  ttsP.catch((e) => { ttsP = null; port.postMessage({ type: "status", state: "error", message: String(e.message || e) }); });
  return ttsP;
}

// say it the way a person would read it
function speakable(t, es) {
  if (es) return String(t)
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/[*#_`>]/g, "")
    .replace(/(\d)\.(\d)/g, "$1,$2")
    .replace(/(\d)\s*kcal\b/gi, "$1 calorías")
    .replace(/(\d)\s*kg\b/gi, "$1 kilos")
    .replace(/(\d)\s*cm\b/gi, "$1 centímetros")
    .replace(/(\d)\s*km\b/gi, "$1 kilómetros")
    .replace(/(\d)\s*g\b/g, "$1 gramos")
    .replace(/(\d)\s*%/g, "$1 por ciento")
    .replace(/−\s*(\d)/g, "menos $1")
    .replace(/(\d)\s*[–-]\s*(\d)/g, "$1 a $2")
    .replace(/[–—]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
  return String(t)
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/[*#_`>]/g, "")
    .replace(/(\d)\s*kcal\b/gi, "$1 calories")
    .replace(/(\d)\s*kg\b/gi, "$1 kilos")
    .replace(/(\d)\s*cm\b/gi, "$1 centimeters")
    .replace(/(\d)\s*km\b/gi, "$1 kilometers")
    .replace(/(\d)\s*g\b/g, "$1 grams")
    .replace(/(\d)\s*%/g, "$1 percent")
    .replace(/−\s*(\d)/g, "minus $1")
    .replace(/(\d)\s*[–-]\s*(\d)/g, "$1 to $2")
    .replace(/[–—]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}
// short pieces so the first one is ready quickly
function pieces(t) {
  const out = [];
  // split after . ! ? followed by a space, so "0.3 kg" stays whole; join very short bits to the next
  let carry = "";
  for (let s of t.split(/(?<=[.!?])\s+/)) {
    s = (carry + " " + s).trim(); carry = "";
    if (!/\w/.test(s)) continue;
    if (s.length < 30) { carry = s; continue; }
    while (s.length > 220) { const cut = s.lastIndexOf(",", 220) > 60 ? s.lastIndexOf(",", 220) + 1 : s.lastIndexOf(" ", 220); out.push(s.slice(0, cut).trim()); s = s.slice(cut).trim(); }
    out.push(s);
  }
  if (carry) out.push(carry);
  // a short first piece gets the voice going sooner
  const c = out[0]?.length > 70 ? out[0].indexOf(", ", 20) : -1;
  if (c > 0 && c < 90) out.splice(0, 1, out[0].slice(0, c + 1), out[0].slice(c + 2));
  return out;
}
function wav(samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.max(-1, Math.min(1, samples[i])) * 32767 | 0, 44 + i * 2);
  return b;
}

// One answer at a time. A "say" may come with more: true, then "add" messages bring the
// next sentences while the coach is still writing, and "end" says nothing more is coming.
// Pieces are spoken in the order they came, one after another.
let job = null;   // { id, voice, speed, queue: [text], ended, i, wake }
// English through eSpeak and misaki's spelling (en-phonemes.js); Spanish from our own rules (es-phonemes.js)
const { phonemesEs } = require("./es-phonemes.js");
const { phonemesEn } = require("./en-phonemes.js");
async function generate(tts, text, voice, speed) {
  if (!VOICES.includes(voice)) voice = "af_heart";
  const ps = voice[0] === "e" ? phonemesEs(text) : await phonemesEn(text, voice[0] === "b");
  const ids = [0, ...[...ps].filter((c) => c in tts.vocab).map((c) => tts.vocab[c]).slice(0, MAX), 0];
  const { ort, session } = tts;
  const out = await session.run({
    input_ids: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]),
    speed: new ort.Tensor("float32", Float32Array.of(speed), [1]),
    voice: new ort.Tensor("int64", BigInt64Array.of(BigInt(VOICES.indexOf(voice))), [1]),
  });
  return { audio: out.waveform.data, sampling_rate: RATE };
}
function waitMore(j) { return new Promise((res) => { j.wake = res; }); }
async function run(j, cacheDir) {
  try {
    const tts = await load(cacheDir);
    for (;;) {
      if (current !== j.id) return;
      if (!j.queue.length) {
        if (j.ended) break;
        await waitMore(j);
        continue;
      }
      const text = j.queue.shift();
      const a = await generate(tts, text, j.voice || "af_heart", j.speed || 1);
      if (current !== j.id) return;
      port.postMessage({ type: "audio", id: j.id, i: j.i++, last: false, wav: new Uint8Array(wav(a.audio, a.sampling_rate)) });
    }
    port.postMessage({ type: "audio", id: j.id, i: j.i, last: true, wav: null });
  } catch (e) {
    if (current === j.id) port.postMessage({ type: "error", id: j.id, message: String(e.message || e) });
  }
}
const poke = (j) => { const w = j.wake; j.wake = null; w?.(); };

port.on("message", async ({ data: m }) => {
  if (m.type === "stop") { current = 0; if (job) { poke(job); job = null; } return; }
  if (m.type === "load") { load(m.cacheDir).catch(() => {}); return; }
  if (m.type === "add" || m.type === "end") {
    if (!job || job.id !== m.id) return;
    if (m.type === "add") job.queue.push(...pieces(speakable(m.text, job.voice?.[0] === "e")));
    else job.ended = true;
    poke(job);
    return;
  }
  if (m.type !== "say") return;
  if (job) poke(job);
  current = m.id;
  job = { id: m.id, voice: m.voice, speed: m.speed, queue: pieces(speakable(m.text || "", m.voice?.[0] === "e")), ended: !m.more, i: 0, wake: null };
  run(job, m.cacheDir);
});
