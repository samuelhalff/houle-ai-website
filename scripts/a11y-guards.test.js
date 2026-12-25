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
  assert.match(html, /<div[^>]*class="my-6 overflow-x-auto"[^>]*tabindex="0"[^>]*role="region"[^>]*aria-label="Tableau 1"[^>]*><table/);
  const regionLabels = [...html.matchAll(/role="region"[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(regionLabels).size, regionLabels.length, "scroll regions need unique names");
  assert.match(html, /<pre[^>]*tabindex="0"[^>]*role="region"[^>]*aria-label="Code 1"/);
});

test("built-HTML checker flags the defects measured on the baseline", () => {
  const { checkHtml, checkHeroPreload } = require("./check-built-a11y");
  const bad =
    '<html><body><main id="main-content"><main class="max-w-3xl">' +
    '<h2 class="text-xl mb-2"></h2>' +
    '<ul><li class="task-list-item"><input type="checkbox" disabled> Item</li></ul>' +
    '<div class="my-6 overflow-x-auto"><table><tr><td>1</td></tr></table></div>' +
    "</main></main></body></html>";
  const problems = checkHtml(bad).join("\n");
  assert.match(problems, /2 <main>/);
  assert.match(problems, /empty <h2>/);
  assert.match(problems, /unnamed <input/);
  assert.match(problems, /scroll region without tabindex/);
  const good =
    '<html><body><main><h2>Sources</h2><label for="e">E-mail</label><input id="e" type="email">' +
    '<input type="checkbox" aria-label="Item"><div class="my-6 overflow-x-auto" tabindex="0" role="region" aria-label="T"><table></table></div></main></body></html>';
  assert.deepEqual(checkHtml(good), []);
  assert.equal(checkHeroPreload('<link rel="preload" as="image" imageSrcSet="/_next/image?url=%2Fassets%2Fhero%2Fx.avif">').length, 1);
  assert.equal(checkHeroPreload('<link rel="preload" as="image" media="(max-width: 639px)" imageSrcSet="/_next/image?url=%2Fassets%2Fhero%2Fx.avif">').length, 0);
});

test("floating WhatsApp button sits inside a named landmark", () => {
  const src = fs.readFileSync(path.join(__dirname, "../src/components/WhatsAppButton.tsx"), "utf8");
  assert.match(src, /<aside aria-label=\{copy\.floatingAriaLabel\}>\s*<a/);
});

test("article halves share one region counter", async () => {
  const { default: Markdown } = await import("react-markdown");
  const { default: remarkGfm } = await import("remark-gfm");
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const counter = { table: 0, code: 0 };
  const plugins = [[rehypeArticleA11y, { tableLabel: "T", codeLabel: "C", counter }]];
  const md = "| a |\n| - |\n| 1 |\n";
  const render = () => renderToStaticMarkup(React.createElement(Markdown, { remarkPlugins: [remarkGfm], rehypePlugins: plugins }, md));
  const html = render() + render();
  const labels = [...html.matchAll(/role="region"[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(labels, ["T 1", "T 2"]);
  const src = fs.readFileSync(path.join(__dirname, "../app/[locale]/ressources/articles/[slug]/page.tsx"), "utf8");
  assert.match(src, /counter: \{ table: 0, code: 0 \}/);
});

test("the two guides link to real headings and export the local examples in all five languages", async () => {
  const { loadTs } = require("./lib/loadTs");
  const { articleGuide, GUIDE_SLUGS } = loadTs(path.join(ROOT, "src/lib/article-guides.ts"));
  const { splitArticleAtMidpoint } = loadTs(path.join(ROOT, "src/lib/articleCta.ts"));
  const { default: Markdown } = await import("react-markdown");
  const { default: remarkGfm } = await import("remark-gfm");
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");

  for (const locale of LOCALES) {
    const { Articles } = require(`../src/translations/${locale}/ressources.json`);
    for (const slug of Object.values(GUIDE_SLUGS)) {
      const { content } = Articles.find((a) => a.slug === slug);
      const guide = articleGuide(slug, content, locale);
      assert.ok(guide, locale + slug);
      const { first, second } = splitArticleAtMidpoint(content);
      const options = { headings: guide.headings, evaluation: slug === GUIDE_SLUGS.evaluation, counter: { table: 0, code: 0 } };
      const html = [first, second].map((body) => renderToStaticMarkup(React.createElement(
        Markdown, { remarkPlugins: [remarkGfm], rehypePlugins: [[rehypeArticleA11y, options]] }, body,
      ))).join("");
      for (const { id } of guide.headings) {
        assert.equal(html.split(`<h2 id="${id}">`).length, 2, `${locale} ${slug} #${id}`);
      }
      assert.match(html, /id="template"/);
      assert.match(html, /id="checklist"/);
      assert.match(html, /type="checkbox"/);
      assert.doesNotMatch(html, /<input[^>]*disabled/);
      const download = decodeURIComponent(guide.href.slice(guide.href.indexOf(",") + 1)).trim();
      if (slug === GUIDE_SLUGS.evaluation) {
        const lines = download.split("\r\n");
        assert.ok(lines.length > 1);
        for (const row of lines) assert.equal(row.split('","').length, 10, locale);
        assert.match(download, /"Q01"/);
        assert.match(html, /class="csv-header"/);
        assert.doesNotMatch(html, /table-hint/);
        assert.match(html, /class="cell-label" aria-hidden="true"/);
        const records = html.match(/<details>[\s\S]*?<\/details>/g) || [];
        assert.equal(records.length, lines.length - 1, locale);
        const cells = (line) => line.slice(1, -1).split('","');
        const headers = cells(lines[0]);
        for (const [i, record] of records.entries()) {
          const values = cells(lines[i + 1]).map((value) => renderToStaticMarkup(value));
          assert.ok(record.includes(`<summary>${values[0]} · ${values[2]}</summary>`), locale);
          for (const [j, header] of headers.entries()) {
            if (j === 0 || j === 2) continue;
            assert.ok(record.includes(`<dt>${header}</dt><dd>${values[j]}</dd>`), `${locale}: ${header}`);
          }
        }
      } else {
        assert.match(download, /12\./);
        assert.doesNotMatch(download, /\*\*|^>/m);
      }
    }
  }
});
