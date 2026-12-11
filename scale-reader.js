// Reads the weight from a photo of a bathroom-scale display, using Claude.
// Credentials: an API key the user saved in Settings (encrypted with Windows'
// own protection via Electron safeStorage), otherwise whatever the Anthropic SDK
// finds by itself (ANTHROPIC_API_KEY, or a profile from `ant auth login`).
const fs = require("fs");
const path = require("path");
const { safeStorage } = require("electron");
const Anthropic = require("@anthropic-ai/sdk").default;
const { betaZodOutputFormat } = require("@anthropic-ai/sdk/helpers/beta/zod");
const { z } = require("zod");

const ScaleReading = z.object({
  readable: z.boolean().describe("false if no scale display, or the digits can't be read with confidence"),
  weight_kg: z.number().nullable().describe("the weight shown, in kg, with every decimal shown on the display"),
  display_text: z.string().describe("exactly what the display shows, e.g. '74.8 with a small 5'"),
});

const PROMPT = `This is a photo of a digital bathroom scale. Read the weight on its display.

Many of these scales show the second decimal as a small raised digit after the main number: "76.4" with a small "0" means 76.40, and "74.8" with a small "5" means 74.85. Include that digit.

Seven-segment digits are easy to confuse (1/7, 3/8, 5/6, 0/8), so look carefully. If you can't read the number with confidence, or the photo doesn't show a scale display, set readable to false and weight_kg to null.`;

let keyFile;
function init(userDataDir) { keyFile = path.join(userDataDir, "anthropic-key.bin"); }

function hasSavedKey() { return !!keyFile && fs.existsSync(keyFile); }
function saveKey(key) {
  key = String(key || "").trim();
  if (!key) throw new Error("The key is empty");
  if (!safeStorage.isEncryptionAvailable()) throw new Error("Windows encryption isn't available, so the key can't be stored safely");
  fs.writeFileSync(keyFile, safeStorage.encryptString(key));
}
function removeKey() { if (hasSavedKey()) fs.rmSync(keyFile); }

function client() {
  if (hasSavedKey()) return new Anthropic({ apiKey: safeStorage.decryptString(fs.readFileSync(keyFile)) });
  return new Anthropic(); // env var or `ant auth login` profile; throws if there is none
}

// one structured reading of a photo with Claude; returns { ok, parsed } or { ok: false, reason, message }
async function readPhoto(dataUrl, schema, prompt, what) {
  const [head, data] = String(dataUrl).split(",");
  const media_type = /png/.test(head) ? "image/png" : /webp/.test(head) ? "image/webp" : "image/jpeg";
  let c;
  try { c = client(); }
  catch { return { ok: false, reason: "setup", message: "Photo reading isn't set up yet. Add an Anthropic API key in Settings." }; }
  try {
    const response = await c.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // if Opus declines, the API retries on a suitable fallback model
      output_config: { effort: "low", format: betaZodOutputFormat(schema) },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type, data } },
          { type: "text", text: prompt },
        ],
      }],
    });
    if (response.stop_reason === "refusal") return { ok: false, reason: "refusal", message: `Claude couldn't read this photo. Please type ${what}.` };
    if (!response.parsed_output) return { ok: false, reason: "parse", message: `Couldn't understand the answer. Please type ${what}.` };
    return { ok: true, parsed: response.parsed_output };
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return { ok: false, reason: "auth", message: "The API key was rejected. Check it in Settings." };
    if (err instanceof Anthropic.PermissionDeniedError) return { ok: false, reason: "auth", message: "This API key isn't allowed to use Claude. Check it in the Claude Console." };
    if (err instanceof Anthropic.RateLimitError) return { ok: false, reason: "rate", message: "Too many requests right now. Try again in a minute." };
    if (err instanceof Anthropic.APIConnectionError) return { ok: false, reason: "offline", message: "Couldn't reach Claude. Check your internet connection." };
    if (err instanceof Anthropic.APIError) return { ok: false, reason: "api", message: `Claude returned an error (${err.status}): ${String(err.message).split("\n")[0]}` };
    if (/authentication method|apiKey/i.test(String(err.message))) return { ok: false, reason: "setup", message: "Photo reading isn't set up yet. Add an Anthropic API key in Settings." };
    return { ok: false, reason: "error", message: String(err.message || err).split("\n")[0] };
  }
}

// dataUrl: "data:image/jpeg;base64,..." (the page shrinks photos to 1600px first)
async function readScale(dataUrl) {
  const res = await readPhoto(dataUrl, ScaleReading, PROMPT, "the weight");
  if (!res.ok) return res;
  const r = res.parsed;
  if (!r.readable || r.weight_kg == null) return { ok: false, reason: "unreadable", message: "The display isn't readable in this photo. Please type the weight.", display: r.display_text };
  if (!(r.weight_kg >= 20 && r.weight_kg <= 400)) return { ok: false, reason: "range", message: `Read ${r.weight_kg} kg, which looks wrong. Please check and type it.` };
  return { ok: true, weight: Math.round(r.weight_kg * 100) / 100, display: r.display_text };
}

// the summary a walking treadmill shows at the end of a session
const TreadmillReading = z.object({
  readable: z.boolean().describe("false if no treadmill display, or nothing can be read with confidence"),
  minutes: z.number().nullable().describe("time walked, in minutes (e.g. 32:15 on the display is 32.25)"),
  distance: z.number().nullable().describe("distance as shown"),
  distance_unit: z.enum(["km", "mi"]).nullable().describe("unit of the distance; km unless the display says miles/MI"),
  speed: z.number().nullable().describe("speed as shown, in the same unit system as the distance (km/h or mph)"),
  incline: z.number().nullable().describe("incline level or percent, if shown"),
  calories: z.number().nullable().describe("calories, if shown"),
  steps: z.number().nullable().describe("steps, if shown"),
  heart_rate: z.number().nullable().describe("heart rate in bpm, if shown"),
  display_text: z.string().describe("what the display shows, briefly"),
});
const TREADMILL_PROMPT = `This is a photo of a walking treadmill's display (console or remote), usually at the end of a session. Read each value it shows: time, distance, speed, incline, calories, steps, heart rate. Leave a value null if it isn't shown.

Many displays cycle through values or show labels like TIME, DIST, SPEED, CAL, STEP. Seven-segment digits are easy to confuse (1/7, 3/8, 5/6, 0/8), so look carefully. Time like 32:15 means 32 minutes 15 seconds. If you can't read the display with confidence, set readable to false.`;
async function readTreadmill(dataUrl) {
  const res = await readPhoto(dataUrl, TreadmillReading, TREADMILL_PROMPT, "the numbers");
  if (!res.ok) return res;
  const r = res.parsed;
  if (!r.readable) return { ok: false, reason: "unreadable", message: "The display isn't readable in this photo. Please type the numbers.", display: r.display_text };
  const mi = r.distance_unit === "mi", k = mi ? 1.609344 : 1;
  const round = (v, d) => v == null ? null : Math.round(v * 10 ** d) / 10 ** d;
  return {
    ok: true, display: r.display_text,
    minutes: round(r.minutes, 1), km: round(r.distance == null ? null : r.distance * k, 2), speed: round(r.speed == null ? null : r.speed * k, 1),
    incline: r.incline, kcal: r.calories, steps: r.steps, hr: r.heart_rate,
  };
}

module.exports = { client, init, hasSavedKey, saveKey, removeKey, readScale, readTreadmill };
