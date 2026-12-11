// Spanish text -> IPA phonemes for Kokoro's Spanish voices (ef_dora, em_alex, em_santa).
// The phonemizer that comes with kokoro-js only has English, and Spanish spelling is regular
// enough to follow rules: letters to sounds, written accents and the usual stress rule,
// numbers read out as words. Castilian sounds (θ for z/ce/ci), yeísmo (ll = y).

const UNITS = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince",
  "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis",
  "veintisiete", "veintiocho", "veintinueve"];
const TENS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const HUNDREDS = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];
function under1000(n) {
  if (n === 100) return "cien";
  const h = Math.floor(n / 100), r = n % 100, out = [];
  if (h) out.push(HUNDREDS[h]);
  if (r < 30) { if (r || !h) out.push(UNITS[r]); }
  else out.push(TENS[Math.floor(r / 10)] + (r % 10 ? " y " + UNITS[r % 10] : ""));
  return out.join(" ");
}
function numberWords(n) {
  if (n >= 1e6) { const m = Math.floor(n / 1e6), r = n % 1e6; return (m === 1 ? "un millón" : numberWords(m).replace(/uno$/, "un") + " millones") + (r ? " " + numberWords(r) : ""); }
  if (n >= 1000) { const k = Math.floor(n / 1000), r = n % 1000; return (k === 1 ? "mil" : under1000(k).replace(/uno$/, "un") + " mil") + (r ? " " + under1000(r) : ""); }
  return under1000(n);
}
// "12.345" or "12,345" as a thousands separator, "0,3" or "0.3" as a decimal
function numbers(t) {
  return t
    .replace(/(\d{1,3})[.,](\d{3})(?![\d])/g, "$1$2")
    .replace(/(\d+)[.,](\d+)/g, (_, a, b) => `${numberWords(+a)} coma ${b.length <= 2 && b[0] !== "0" ? numberWords(+b) : [...b].map(d => UNITS[+d]).join(" ")}`)
    .replace(/\d+/g, d => numberWords(+d));
}

const V = "aeiouáéíóúü";
const ACC = { "á": "a", "é": "e", "í": "i", "ó": "o", "ú": "u", "ü": "u" };
// short words said without stress
const WEAK = new Set("el la los las lo un una unos unas de del al a en con por para sin y o u e ni que se me te le les nos os mi mis tu tus su sus si como pero cuando donde mas".split(" "));

function word(w) {
  w = w.toLowerCase();
  if (w === "y") return "i";
  // stress: the written accent, else the next-to-last vowel group (word ends in a vowel, n or s), else the last
  const groups = [];   // [start, end) of each vowel group in w
  for (let i = 0; i < w.length; i++) {
    if (!V.includes(w[i]) || (w[i] === "u" && i > 0 && "qg".includes(w[i - 1]) && "eéiíí".includes(w[i + 1] || ""))) continue;
    let j = i + 1;
    // i/u with no accent join the vowel next to them (diphthong); two strong vowels split
    while (j < w.length && V.includes(w[j]) && ("iuü".includes(w[j]) || "iuü".includes(w[j - 1]))) j++;
    groups.push([i, j]); i = j - 1;
  }
  let st = groups.findIndex(([a, b]) => /[áéíóú]/.test(w.slice(a, b)));
  if (st < 0) st = /[aeiouns]$/.test(w) ? groups.length - 2 : groups.length - 1;
  if (st < 0) st = 0;
  if (groups.length < 2 && WEAK.has(w)) st = -1;
  // each group has one main vowel (an accented one, else a strong a/e/o, else the last); the others glide (i -> j, u -> w)
  const role = {};   // index -> "nucleus" | "glide"
  groups.forEach(([a, b], g) => {
    let nuc = -1;
    for (let k = a; k < b; k++) if (/[áéíóú]/.test(w[k])) nuc = k;
    if (nuc < 0) for (let k = a; k < b; k++) if (/[aeo]/.test(w[k])) { nuc = k; break; }
    if (nuc < 0) nuc = b - 1;
    for (let k = a; k < b; k++) role[k] = k === nuc ? (g === st ? "stress" : "nucleus") : "glide";
  });

  let out = "";
  for (let i = 0; i < w.length; i++) {
    const c = w[i], n = w[i + 1] || "", p = i ? w[i - 1] : "";
    if (V.includes(c)) {
      if (!role[i]) continue;   // the silent u of que, qui, gue, gui
      const base = ACC[c] || c;
      if (role[i] === "glide") { out += base === "i" ? "j" : base === "u" ? "w" : base; continue; }
      out += (role[i] === "stress" ? "ˈ" : "") + base; continue;
    }
    switch (c) {
      case "b": case "v": out += !p || "mn".includes(p) ? "b" : "β"; break;
      case "c":
        if (n === "h") { out += "ʧ"; i++; }
        else out += "eéiíí".includes(n) ? "θ" : "k";
        break;
      case "d": out += !p || "nl".includes(p) ? "d" : "ð"; break;
      case "g": out += "eéiíí".includes(n) ? "x" : !p || p === "n" ? "ɡ" : "ɣ"; break;
      case "h": break;
      case "j": out += "x"; break;
      case "l": if (n === "l") { out += "ʝ"; i++; } else out += "l"; break;
      case "ñ": out += "ɲ"; break;
      case "q": out += "k"; break;
      case "r":
        if (n === "r") { out += "r"; i++; }
        else out += !p || "nls".includes(p) ? "r" : "ɾ";
        break;
      case "x": out += "ks"; break;
      case "y": out += !n || !V.includes(n) ? "i" : "ʝ"; break;
      case "z": out += "θ"; break;
      case "w": out += "w"; break;
      default: if (/[a-zñ]/.test(c)) out += c;
    }
  }
  return out;
}

// a whole sentence; punctuation is kept for the pauses
function phonemesEs(text) {
  return numbers(String(text))
    .replace(/%/g, " por ciento")
    .split(/(\s+|[;:,.!?¡¿—…"«»“”(){}[\]]+)/)
    .map(part => /^[a-záéíóúüñ]+$/i.test(part) ? word(part) : /^[;:,.!?¡¿—…"«»“”(){}[\]]+$/.test(part) ? part : /^\s+$/.test(part) ? " " : part.replace(/[^a-záéíóúüñ\s]/gi, "").split(/\s+/).filter(Boolean).map(word).join(" "))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

module.exports = { phonemesEs, numberWords };
