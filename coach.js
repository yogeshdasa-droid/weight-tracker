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
- Keep answers short: usually 2–5 sentences or a short list. Answer in the language the user writes in.
- You are not a doctor. For medical symptoms, medication, supplements doses, or very fast weight loss (more than about 1% of body weight a week for several weeks), suggest they check with their doctor or their coach.
- Write plain text with simple dashes for lists; no tables, no headings, no markdown symbols like ** or #.`;

let current = null; // { controller }

async function ask(sender, { id, messages, context }) {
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
        { type: "text", text: SYSTEM },
        { type: "text", text: "The user's data (from the app, today is " + new Date().toDateString() + "):\n\n" + String(context || "").slice(0, 40000) },
      ],
      messages: messages.slice(-30).map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.text || "").slice(0, 8000) })),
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

function stop() { current?.controller.abort(); }

module.exports = { ask, stop };
