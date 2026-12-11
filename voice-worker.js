// Natural voice for the coach: Kokoro (an 82M open text-to-speech model, Apache-2.0),
// run locally with kokoro-js. Lives in its own utility process so the window never
// stalls while it speaks. The model (~160 MB) downloads once into the data folder.
const port = process.parentPort;
const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
let ttsP = null, current = 0;

function load(cacheDir) {
  if (ttsP) return ttsP;
  ttsP = (async () => {
    const { env } = await import("@huggingface/transformers");
    env.cacheDir = cacheDir;
    env.allowRemoteModels = true;
    const { KokoroTTS } = await import("kokoro-js");
    const files = {};
    const tts = await KokoroTTS.from_pretrained(MODEL, {
      dtype: "fp16", device: "cpu",
      progress_callback: (p) => {
        if (p.status !== "progress" || !p.total) return;
        files[p.file] = [p.loaded, p.total];
        const v = Object.values(files), done = v.reduce((s, x) => s + x[0], 0), all = v.reduce((s, x) => s + x[1], 0);
        port.postMessage({ type: "status", state: "downloading", percent: Math.round(done / all * 100) });
      },
    });
    port.postMessage({ type: "status", state: "ready" });
    return tts;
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
// kokoro-js only reads English; Kokoro itself also has Spanish voices (ef_dora, em_alex, em_santa).
// For those: Spanish phonemes from our own rules (es-phonemes.js), then the model as usual.
const { phonemesEs } = require("./es-phonemes.js");
async function generate(tts, text, voice, speed) {
  if (voice[0] !== "e") return tts.generate(text, { voice, speed });
  const { input_ids } = tts.tokenizer(phonemesEs(text), { truncation: true });
  return tts.generate_from_ids(input_ids, { voice, speed });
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
