// Makes docs/GUIDE.md (English) and docs/GUIA.md (Spanish) from the in-app help (help.js), so GitHub shows the same guide.
// Run: node tools/make_guide.js
const fs = require("fs"), path = require("path");
const HELP = require("../help.js");
const out = { en: ["GUIDE.md", "Versión en español: [GUIA.md](GUIA.md)"], es: ["GUIA.md", "English version: [GUIDE.md](GUIDE.md)"] };
for (const [lang, [file, other]] of Object.entries(out)) {
  const h = HELP[lang], slug = s => s.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, "").trim().replace(/\s+/g, "-");
  const md = [`# ${h.title}`, "", other, "", h.intro, "", ...h.topics.map(([ic, t]) => `- [${ic} ${t}](#${slug(t)})`), ""];
  for (const [ic, t, steps] of h.topics) md.push(`<a id="${slug(t)}"></a>`, `## ${ic} ${t}`, "", ...steps.map((s, i) => `${i + 1}. ${s}`), "");
  fs.writeFileSync(path.join(__dirname, "..", "docs", file), md.join("\n"));
  console.log("wrote docs/" + file);
}
