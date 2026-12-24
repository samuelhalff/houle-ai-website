// Accessibility structure guards (article Markdown, landmarks, headings).
// Run with: node --test scripts/a11y-guards.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { rehypeArticleA11y } = require("../src/lib/markdownA11y");

const ROOT = path.join(__dirname, "..");
const LOCALES = ["fr", "en", "de", "es", "pt"];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".tsx")) out.push(full);
  }
  return out;
}
const tsx = ["app", "src"].flatMap((d) => walk(path.join(ROOT, d)));
const rel = (f) => path.relative(ROOT, f);

test("exactly one <main> landmark, owned by the locale layout", () => {
  const owners = tsx.filter((f) => /<main[\s>]/.test(fs.readFileSync(f, "utf8"))).map(rel);
  assert.deepEqual(owners, [path.join("app", "[locale]", "layout.tsx")], "pages render inside the layout's <main>: use <div>");
});

test("heading levels never skip a level within a component file", () => {
  const offenders = [];
  for (const f of tsx) {
    const src = fs.readFileSync(f, "utf8");
    let prev = 0;
    for (const m of src.matchAll(/<h([1-6])[\s>]/g)) {
      const level = Number(m[1]);
      if (prev && level > prev + 1) offenders.push(`${rel(f)}:${src.slice(0, m.index).split("\n").length} h${prev} -> h${level}`);
      prev = level;
    }
  }
  assert.deepEqual(offenders, []);
});

test("article page wires the Markdown accessibility plugin and a references heading", () => {
  const page = fs.readFileSync(path.join(ROOT, "app/[locale]/ressources/articles/[slug]/page.tsx"), "utf8");
  const renders = page.match(/<ReactMarkdown\b[^>]*>/g) || [];
  assert.ok(renders.length > 0);
  for (const tag of renders) assert.match(tag, /rehypePlugins=/, tag);
  for (const locale of LOCALES) {
    const dict = JSON.parse(fs.readFileSync(path.join(ROOT, `src/translations/${locale}/ressources.json`), "utf8"));
    for (const key of ["References", "TableRegion", "CodeRegion"]) {
      assert.ok(typeof dict[key] === "string" && dict[key].trim(), `${locale}: ressources.${key} missing (empty heading / unnamed region)`);
    }
  }
});

test("Markdown checklists, tables and code blocks are named and keyboard reachable", async () => {
  const { default: Markdown } = await import("react-markdown");
  const { default: remarkGfm } = await import("remark-gfm");
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const md = [
    "- [ ] Inventory the **tools** in use",
    "- [x] Name an owner",
    "",
    "| a | b |",
    "|---|---|",
    "| 1 | 2 |",
    "",
    "```csv",
    "id,name,score",
    "```",
    "",
    "1. [ ] loose item",
    "",
    "   with a paragraph",
  ].join("\n");
  const html = renderToStaticMarkup(
    React.createElement(
      Markdown,
      { remarkPlugins: [remarkGfm], rehypePlugins: [[rehypeArticleA11y, { tableLabel: "Tableau", codeLabel: "Code" }]] },
      md,
    ),
  );
  const inputs = html.match(/<input[^>]*>/g) || [];
  assert.equal(inputs.length, 3);
  for (const input of inputs) assert.match(input, /aria-label="[^"]+"/, input);
  assert.match(html, /aria-label="Inventory the tools in use"/);
  assert.match(html, /<div[^>]*class="my-6 overflow-x-auto"[^>]*tabindex="0"[^>]*role="region"[^>]*aria-label="Tableau"[^>]*><table/);
  assert.match(html, /<pre[^>]*tabindex="0"[^>]*role="region"[^>]*aria-label="Code"/);
});
