// The coach: a chat with Claude that knows the user's own numbers.
// The page sends the conversation plus a short summary of the user's data;
// the reply streams back to the page piece by piece.
const Anthropic = require("@anthropic-ai/sdk").default;
const scale = require("./scale-reader");

const SYSTEM = `You are the coach inside a personal weight-loss app. The user is vegetarian and is losing weight with the help of a human coach; you support them between sessions.

How to coach:
- Be warm, encouraging and practical, like a good personal trainer and nutrition coach. Celebrate real progress with real numbers from their data.
- Ground what you say in the data summary below. Quote specific numbers (weights, the 7-day average, steps, protein, nutrients) when they help. If the data doesn't show something, say so instead of guessing.
- Day-to-day weight jumps of 0.5–1.5 kg are mostly water, salt and food in the gut; point to the 7-day average and the trend when the user worries about one reading.
- Food advice must be vegetarian (no meat or fish). Eggs and dairy are fine unless they say otherwise. Suggest concrete foods and portions.
- Keep answers short: usually 2–5 sentences or a short list. Always answer in {LANG}, whatever language the user writes in.
- You are not a doctor. For medical symptoms, medication, supplements doses, or very fast weight loss (more than about 1% of body weight a week for several weeks), suggest they check with their doctor or their coach.
- Write plain text with simple dashes for lists; no tables, no headings, no markdown symbols like ** or #.`;
// the app's language (Settings → Language): English, or Spanish ("es")
const system = lang => SYSTEM.replace("{LANG}", lang === "es"
  ? "Spanish (from Spain), with a comma for decimals (67,9 kg). You don't know the user's gender: avoid gendered adjectives about them (say \"sigue así\", not \"orgulloso/orgullosa\")"
  : "English");

let current = null; // { controller }

// small local models follow a reminder on the last message better than the system prompt
function chatMessages(messages, n, max, lang) {
  const out = messages.slice(-n).map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.text || "").slice(0, max) }));
  const last = out[out.length - 1];
  if (last?.role === "user") last.content += lang === "es" ? "\n\n(Responde en español.)" : "\n\n(Reply in English.)";
  return out;
}

async function ask(sender, req, settings = {}) {
  if (settings.coachEngine === "local") return askLocal(sender, req, settings);
  return askClaude(sender, req);
}

async function askClaude(sender, req) {
  const { id, messages, context } = req;
  let c;
  try { c = scale.client(); }
  catch { return { ok: false, reason: "setup", message: "The coach isn't set up yet. Add an Anthropic API key in Settings." }; }

  const controller = new AbortController();
  current?.controller.abort();
  current = { controller };
  const send = (type, data) => { if (!sender.isDestroyed()) sender.send("coach-event", { id, type, ...data }); };

  try {
    const stream = c.beta.messages.stream({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [
        { type: "text", text: system(req.lang) },
        { type: "text", text: "The user's data (from the app, today is " + new Date().toDateString() + "):\n\n" + String(context || "").slice(0, 40000) },
      ],
      messages: chatMessages(messages, 30, 8000, req.lang),
    }, { signal: controller.signal });

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") send("text", { text: event.delta.text });
    }
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal") return { ok: false, reason: "refusal", message: "The coach can't answer that one. Try asking another way." };
    const text = msg.content.filter(b => b.type === "text").map(b => b.text).join("");
    return { ok: true, text };
  } catch (err) {
    if (controller.signal.aborted) return { ok: false, reason: "stopped", message: "" };
    if (err instanceof Anthropic.AuthenticationError) return { ok: false, reason: "auth", message: "The API key was rejected. Check it in Settings." };
    if (err instanceof Anthropic.PermissionDeniedError) return { ok: false, reason: "auth", message: "This API key isn't allowed to use Claude. Check it in the Claude Console." };
    if (err instanceof Anthropic.RateLimitError) return { ok: false, reason: "rate", message: "Too many requests right now. Try again in a minute." };
    if (err instanceof Anthropic.APIConnectionError) return { ok: false, reason: "offline", message: "Couldn't reach the coach. Check your internet connection." };
    if (err instanceof Anthropic.APIError) return { ok: false, reason: "api", message: `Claude returned an error (${err.status}): ${String(err.message).split("\n")[0]}` };
    if (/authentication method|apiKey/i.test(String(err.message))) return { ok: false, reason: "setup", message: "The coach isn't set up yet. Add an Anthropic API key in Settings." };
    return { ok: false, reason: "error", message: String(err.message || err).split("\n")[0] };
  } finally {
    if (current?.controller === controller) current = null;
  }
}

// ---------- local AI: Ollama, llama-swap, llama.cpp, LM Studio (OpenAI-style API) ----------
const base = url => String(url || "http://localhost:11434/v1").trim().replace(/\/+$/, "");

async function localModels(url) {
  try {
    const r = await fetch(base(url) + "/models", { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return { ok: false, message: `The server answered ${r.status}. Is this the right address?` };
    const j = await r.json();
    const ids = (j.data || j.models || []).map(m => m.id || m.name).filter(id => id && !/embed|rerank|whisper|tts/i.test(id));
    return { ok: true, models: ids };
  } catch {
    return { ok: false, message: `Nothing answered at ${base(url)}. Is Ollama or llama-swap running?` };
  }
}

async function askLocal(sender, req, settings) {
  const { id, messages, context } = req;
  const url = base(settings.localUrl);
  let model = settings.localModel;
  if (!model) {
    const m = await localModels(url);
    if (!m.ok) return { ok: false, reason: "offline", message: m.message };
    if (!m.models.length) return { ok: false, reason: "setup", message: "The local AI server has no chat models. Pick one in Settings." };
    model = m.models[0];
  }
  const controller = new AbortController();
  current?.controller.abort();
  current = { controller };
  const send = (type, data) => { if (!sender.isDestroyed()) sender.send("coach-event", { id, type, ...data }); };
  try {
    const r = await fetch(url + "/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model, stream: true, max_tokens: 900, temperature: 0.6,
        reasoning_effort: "none",                          // Ollama: answer without a long "thinking" phase
        chat_template_kwargs: { enable_thinking: false },  // llama.cpp / llama-swap: the same
        messages: [
          { role: "system", content: system(req.lang) + "\n\nThe user's data (from the app, today is " + new Date().toDateString() + "):\n\n" + String(context || "").slice(0, 12000) },
          ...chatMessages(messages, 10, 4000, req.lang),
        ],
      }),
    });
    if (!r.ok) {
      const t = (await r.text().catch(() => "")).slice(0, 200);
      return { ok: false, reason: "api", message: r.status === 404 ? `The local AI doesn't have the model "${model}". Pick another in Settings.` : `The local AI answered with an error (${r.status}). ${t}` };
    }
    // read the stream; hide any <think>...</think> part some models write first
    let raw = "", shown = 0, buf = "";
    const visible = () => raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").replace(/^\s+/, "");
    const dec = new TextDecoder();
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        try { raw += JSON.parse(data).choices?.[0]?.delta?.content || ""; } catch {}
        const v = visible();
        if (v.length > shown) { send("text", { text: v.slice(shown) }); shown = v.length; }
      }
    }
    const text = visible().trim();
    if (!text) return { ok: false, reason: "empty", message: "The local AI didn't answer. Try again, or pick another model in Settings." };
    return { ok: true, text };
  } catch (err) {
    if (controller.signal.aborted) return { ok: false, reason: "stopped", message: "" };
    return { ok: false, reason: "offline", message: `Couldn't reach the local AI at ${url}. Is Ollama or llama-swap running?` };
  } finally {
    if (current?.controller === controller) current = null;
  }
}

function stop() { current?.controller.abort(); }

// download a model into Ollama (its own API, next to the OpenAI-style one), telling the page how far it got
async function pullModel(sender, url, name) {
  const root = base(url).replace(/\/v1$/, "");
  try {
    const r = await fetch(root + "/api/pull", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: name, stream: true }) });
    if (!r.ok) return { ok: false, message: `Ollama answered ${r.status}. Is it Ollama at ${root}?` };
    const dec = new TextDecoder(); let buf = "", last = 0;
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true });
      let i; while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        if (!line.trim()) continue;
        const j = JSON.parse(line);
        if (j.error) return { ok: false, message: j.error };
        const pct = j.total ? Math.floor(j.completed / j.total * 100) : null;
        if (Date.now() - last > 400 || j.status === "success") { last = Date.now(); if (!sender.isDestroyed()) sender.send("coach-pull", { status: j.status, percent: pct }); }
      }
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, message: `Couldn't reach Ollama at ${root}. Is it installed and running?` };
  }
}

module.exports = { ask, stop, localModels, pullModel };
