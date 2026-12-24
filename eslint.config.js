// npm run lint. Two worlds: the app's own side (Node, CommonJS) and the pages (browser scripts that share index.html's helpers).
const js = require("@eslint/js");
const globals = require("globals");
const fs = require("fs");
const path = require("path");

const read = (f) => fs.readFileSync(path.join(__dirname, f), "utf8");
// what index.html's script declares at the top is there for every page script (DATA, esc, fmt, toast, api, showTab…)
// and what each one puts on window for the others (WALK, KEEP, TREADMILL…)
const pages = ["index.html", ...[...read("index.html").matchAll(/<script src="(\w[\w-]*\.js)"/g)].map((m) => m[1])];
const shared = Object.fromEntries([...[...read("index.html").matchAll(/^(?:async )?(?:function|const|let|var) ([\w$]+)/gm)].map((m) => [m[1], "writable"]),
  ...pages.flatMap((f) => [...read(f).matchAll(/window\)?\.([A-Za-z]\w*)\s*=[^=]/g)].map((m) => [m[1], "readonly"]))]);
// scripts inside a page, with their own line numbers
const inHtml = {
  preprocess(text, name) {
    const out = [];
    for (const m of text.matchAll(/<script>([\s\S]*?)<\/script>/g)) out.push({ text: "\n".repeat(text.slice(0, m.index).split("\n").length - 1) + m[1], filename: `${path.basename(name, ".html")}-${out.length}.js` });
    return out;
  },
  postprocess: (lists) => lists.flat(),
};
const rules = {
  "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true, varsIgnorePattern: "^_" }],
  "no-empty": ["error", { allowEmptyCatch: true }],
  eqeqeq: ["error", "always", { null: "ignore" }],
  "no-var": "off", "no-implied-eval": "error", "no-new-func": "error",
  "no-cond-assign": ["error", "except-parens"],
  "no-irregular-whitespace": ["error", { skipStrings: true, skipTemplates: true, skipRegExps: true }],
};

module.exports = [
  { ignores: ["dist/", "node_modules/", "data/", "server/.wrangler/", "**/*.min.js"] },
  js.configs.recommended,
  { rules },
  { files: ["main.js", "main/*.js", "coop.js", "xlsx.js", "scale-reader.js", "preload.js", "tools/*.js", "test/*.js", "eslint.config.js"], languageOptions: { sourceType: "commonjs", globals: { ...globals.node } } },
  { files: ["preload.js"], languageOptions: { globals: { location: "readonly" } } },
  { files: ["server/*.js"], languageOptions: { sourceType: "module", globals: { ...globals.serviceworker } } },
  { files: ["*.html", "server/*.html"], plugins: { page: { processors: { html: inHtml } } }, processor: "page/html" },
  { files: ["*.js", "**/*.html/*.js"], ignores: ["main.js", "coop.js", "xlsx.js", "scale-reader.js", "preload.js", "eslint.config.js"],
    languageOptions: { sourceType: "script", globals: { ...globals.browser, desktop: "readonly", L: "readonly", maplibregl: "readonly", module: "writable" } } },
  { files: ["*.js", "index.html/*.js"], ignores: ["main.js", "coop.js", "xlsx.js", "scale-reader.js", "preload.js", "eslint.config.js"], languageOptions: { globals: shared } },
  { files: ["index.html/*.js", "walk.js"], rules: { "no-redeclare": ["error", { builtinGlobals: false }], "no-unused-vars": ["error", { ...rules["no-unused-vars"][1], vars: "local" }] } },
  { files: ["xlsx.js"], rules: { "no-control-regex": "off" } },
];
