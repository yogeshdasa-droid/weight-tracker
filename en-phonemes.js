// English text -> the phonemes Paradee reads (misaki's spelling, the one Kokoro was trained on).
// Text is tidied the way kokoro-js does it (Apache-2.0: numbers, money, times, Mr/Dr), phonemized
// with eSpeak NG (the phonemizer package, as kokoro-js does), then changed into misaki's spelling
// with Paradee's own table (web/misaki.js in github.com/sahilmahendrakar/paradee, Apache-2.0):
// fed raw eSpeak phonemes, Paradee mumbles.

function year(t) {
  if (t.includes(".")) return t;
  if (t.includes(":")) { const [h, m] = t.split(":").map(Number); return m === 0 ? `${h} o'clock` : m < 10 ? `${h} oh ${m}` : `${h} ${m}`; }
  const y = parseInt(t.slice(0, 4), 10);
  if (y < 1100 || y % 1000 < 10) return t;
  const a = t.slice(0, 2), b = parseInt(t.slice(2, 4), 10), s = t.endsWith("s") ? "s" : "";
  if (y % 1000 >= 100 && y % 1000 <= 999) { if (b === 0) return `${a} hundred${s}`; if (b < 10) return `${a} oh ${b}${s}`; }
  return `${a} ${b}${s}`;
}
function money(t) {
  const unit = t[0] === "$" ? "dollar" : "pound";
  if (isNaN(Number(t.slice(1)))) return `${t.slice(1)} ${unit}s`;
  if (!t.includes(".")) return `${t.slice(1)} ${unit}${t.slice(1) === "1" ? "" : "s"}`;
  const [a, b] = t.slice(1).split("."), c = parseInt(b.padEnd(2, "0"), 10);
  return `${a} ${unit}${a === "1" ? "" : "s"} and ${c} ${t[0] === "$" ? (c === 1 ? "cent" : "cents") : (c === 1 ? "penny" : "pence")}`;
}
const point = (t) => { const [a, b] = t.split("."); return `${a} point ${b.split("").join(" ")}`; };
function tidy(t) {
  return t.replace(/[‘’]/g, "'").replace(/[“”«»]/g, '"').replace(/[^\S \n]/g, " ").replace(/  +/g, " ")
    .replace(/\bD[Rr]\.(?= [A-Z])/g, "Doctor").replace(/\b(?:Mr\.|MR\.(?= [A-Z]))/g, "Mister")
    .replace(/\b(?:Ms\.|MS\.(?= [A-Z]))/g, "Miss").replace(/\b(?:Mrs\.|MRS\.(?= [A-Z]))/g, "Mrs")
    .replace(/\betc\.(?! [A-Z])/gi, "etc").replace(/\b(y)eah?\b/gi, "$1e'a")
    .replace(/\d*\.\d+|\b\d{4}s?\b|(?<!:)\b(?:[1-9]|1[0-2]):[0-5]\d\b(?!:)/g, year)
    .replace(/(?<=\d),(?=\d)/g, "")
    .replace(/[$£]\d+(?:\.\d+)?(?: hundred| thousand| (?:[bm]|tr)illion)*\b|[$£]\d+\.\d\d?\b/gi, money)
    .replace(/\d*\.\d+/g, point).replace(/(?<=\d)-(?=\d)/g, " to ").replace(/(?<=\d)S/g, " S")
    .replace(/(?<=[BCDFGHJ-NP-TV-Z])'?s\b/g, "'S").replace(/(?<=X')S\b/g, "s")
    .replace(/(?:[A-Za-z]\.){2,} [a-z]/g, (m) => m.replace(/\./g, "-")).replace(/(?<=[A-Z])\.(?=[A-Z])/gi, "-").trim();
}

// misaki's eSpeak-to-misaki table, as Paradee uses it
const E2M = [["ʔˌn̩", "ʔn"], ["ʔn̩", "ʔn"], ["aɪ", "I"], ["aʊ", "W"], ["dʒ", "ʤ"], ["eɪ", "A"], ["e", "A"], ["tʃ", "ʧ"], ["ɔɪ", "Y"],
  ["ʲo", "jo"], ["ʲə", "jə"], ["ʲ", ""], ["ɚ", "əɹ"], ["r", "ɹ"], ["x", "k"], ["ç", "k"], ["ɬ", "l"], ["̃", ""]];
const END = `(?=[\\s;:,.!?—…"“”()]|$)`;
function toMisaki(ps, british) {
  if (british) ps = ps.split("eə").join("ɛː");
  for (const [a, b] of E2M) ps = ps.split(a).join(b);
  ps = ps.replace(/(\S)̩/gu, "ᵊ$1").replace(/̩/g, "");
  ps = ps.replace(new RegExp("əl" + END, "gu"), "ᵊl");
  // misaki keeps ɐ for the article "a" (and in British, "an")
  ps = british ? ps.replace(/ɐ(?!n?(?:[\s;:,.!?—…"“”()]|$))/gu, "ə") : ps.replace(/ɐ(?![\s;:,.!?—…"“”()]|$)/gu, "ə");
  if (british) ps = ps.split("iə").join("ɪə").split("əʊ").join("Q").replace(/(^|\s)ðɪ(?=\s|$)/gu, "$1ði");
  else ps = ps.split("oʊ").join("O").split("ɜːɹ").join("ɜɹ").split("ɜː").join("ɜɹ").split("ɪə").join("iə").split("ː").join("");
  ps = ps.split("o").join("ɔ");
  return ps.split("ɾ").join("T").split("ʔ").join("t");
}

const PUNCT = /(\s*[;:,.!?¡¿—…"«»“”(){}[\]]+\s*)+/g;
let espeak = null;
async function phonemesEn(text, british = false) {
  espeak ??= import("phonemizer").then((m) => m.phonemize);
  const phonemize = await espeak, t = tidy(text), parts = [];
  let at = 0;
  for (const m of t.matchAll(PUNCT)) { if (at < m.index) parts.push([false, t.slice(at, m.index)]); parts.push([true, m[0]]); at = m.index + m[0].length; }
  if (at < t.length) parts.push([false, t.slice(at)]);
  const lang = british ? "en" : "en-us";
  let ps = (await Promise.all(parts.map(async ([p, s]) => p ? s : (await phonemize(s, lang)).join(" ")))).join("");
  ps = ps.replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g, " ").replace(/ z(?=[;:,.!?¡¿—…"«»“” ]|$)/g, "z");
  if (!british) ps = ps.replace(/(?<=nˈaɪn)ti(?!ː)/g, "di");
  return toMisaki(ps.trim(), british);
}

module.exports = { phonemesEn, toMisaki };
