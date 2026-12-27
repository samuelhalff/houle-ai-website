// Design-system guards: opaque text colours and token contrast.
// Run with: node --test scripts/ui-guards.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SCAN_DIRS = ["src", "app"];
const EXT = /\.(tsx|ts|css)$/;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (EXT.test(entry.name) && !entry.name.endsWith(".test.ts")) out.push(full);
  }
  return out;
}

const files = SCAN_DIRS.flatMap((d) => walk(path.join(ROOT, d)));
const read = (f) => fs.readFileSync(f, "utf8");
const lineOf = (src, idx) => src.slice(0, idx).split("\n").length;
const rel = (f) => path.relative(ROOT, f);

// --- 1. Text colour opacity ------------------------------------------------
// `text-foreground/70`, `hover:text-muted-foreground/60`, `text-[#fff]/50`,
// `text-opacity-50`. Font-size/line-height shorthands (`text-sm/6`) are allowed.
const SIZE = "(?:xs|sm|base|lg|[2-9]?xl)";
const TEXT_OPACITY = new RegExp(
  String.raw`(?<![\w-])(?:[\w\[\]=-]+:)*text-(?:(?!${SIZE}\/)[a-z]+(?:-[a-z]+)*(?:-\d{2,3})?|\[(?:#|rgb|hsl|oklch|color)[^\]]*\])\/(?:\d|\.|\[)`,
  "g",
);
const TEXT_OPACITY_UTIL = /(?<![\w-])(?:[\w-]+:)*(?:text|border)-opacity-\d+/g;

function findTextOpacity(src) {
  const hits = [];
  for (const re of [TEXT_OPACITY, TEXT_OPACITY_UTIL]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) hits.push({ idx: m.index, cls: m[0] });
  }
  return hits;
}

// --- 2. Partial opacity on text-bearing elements ---------------------------
// opacity-0 / opacity-100 (show/hide) and disabled states are fine; a partial
// opacity is only allowed on SVG shapes or aria-hidden decorations.
const PARTIAL_OPACITY = /(?<![\w-])((?:[\w\[\]=-]+:)*)opacity-(?:[1-9]|[1-9][0-9])(?![\d\w])/g;
const DISABLED_VARIANT = /disabled/;
const DECORATIVE_TAGS = new Set(["svg", "circle", "path", "rect", "line", "polyline", "polygon", "g", "img", "Image"]);

function findPartialOpacity(src) {
  const hits = [];
  PARTIAL_OPACITY.lastIndex = 0;
  let m;
  while ((m = PARTIAL_OPACITY.exec(src))) {
    if (DISABLED_VARIANT.test(m[1])) continue;
    const start = src.lastIndexOf("<", m.index);
    const tagMatch = start >= 0 ? /^<([A-Za-z][\w.]*)/.exec(src.slice(start)) : null;
    const end = src.indexOf(">", m.index);
    const tagText = start >= 0 ? src.slice(start, end < 0 ? undefined : end) : "";
    if (tagMatch && DECORATIVE_TAGS.has(tagMatch[1])) continue;
    if (/aria-hidden/.test(tagText)) continue;
    hits.push({ idx: m.index, cls: m[0] });
  }
  return hits;
}

test("no text-opacity utilities in src/ and app/", () => {
  const offenders = [];
  for (const f of files) {
    const src = read(f);
    for (const h of findTextOpacity(src)) offenders.push(`${rel(f)}:${lineOf(src, h.idx)} ${h.cls}`);
  }
  assert.deepEqual(offenders, [], "use an opaque token (text-foreground-secondary, text-muted-foreground…)");
});

test("no partial opacity on text-bearing elements", () => {
  const offenders = [];
  for (const f of files) {
    if (!f.endsWith(".tsx")) continue;
    const src = read(f);
    for (const h of findPartialOpacity(src)) offenders.push(`${rel(f)}:${lineOf(src, h.idx)} ${h.cls}`);
  }
  assert.deepEqual(offenders, [], "partial opacity lowers text contrast: use an opaque colour token");
});

test("detectors catch the patterns they target", () => {
  const bad = [
    'className="text-foreground/70"',
    'className="hover:text-muted-foreground/60"',
    'className="text-white/80"',
    'className="text-brand-500/40"',
    'className="text-[#fff]/50"',
    '@apply text-foreground/[0.82];',
    'className="border-input border-opacity-20"',
  ];
  for (const s of bad) assert.ok(findTextOpacity(s).length > 0, s);
  const good = ['className="text-sm/6 text-foreground"', 'className="bg-foreground/40 decoration-brand/40"', 'className="text-[10px]/5"'];
  for (const s of good) assert.equal(findTextOpacity(s).length, 0, s);
  assert.equal(findPartialOpacity('<p className="text-sm opacity-70">x</p>').length, 1);
  assert.equal(findPartialOpacity('<a className="hover:opacity-80">x</a>').length, 1);
  assert.equal(findPartialOpacity('<circle className="opacity-25" />').length, 0);
  assert.equal(findPartialOpacity('<span aria-hidden="true" className="group-hover:opacity-80" />').length, 0);
  assert.equal(findPartialOpacity('<button className="disabled:opacity-50">x</button>').length, 0);
  assert.equal(findPartialOpacity('<div className="opacity-0 md:opacity-100">x</div>').length, 0);
});

// --- 3. Prose link styling must not reach components -----------------------
test("global prose link rule excludes .not-prose and keeps zero specificity", () => {
  const css = read(path.join(ROOT, "app/globals.css"));
  assert.doesNotMatch(css, /\.prose\s+a\s*[,{:]/, "`.prose a` overrides buttons inside .not-prose (article CTA measured 1.1:1)");
  assert.match(css, /\.prose :where\(a\):not\(:where\(\[class~="not-prose"\]/);
});

// --- 4. Token contrast (both themes) ---------------------------------------
function oklchToSrgb(L, C, H) {
  const h = (H * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((x) => Math.min(1, Math.max(0, x)));
}
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b; // linear sRGB already
function contrast(t1, t2) {
  const y1 = luminance(oklchToSrgb(...t1));
  const y2 = luminance(oklchToSrgb(...t2));
  return (Math.max(y1, y2) + 0.05) / (Math.min(y1, y2) + 0.05);
}

function parseTokens(css, selector) {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `${selector} block not found in globals.css`);
  const block = css.slice(start, css.indexOf("}", start));
  const tokens = {};
  for (const m of block.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*;/g)) {
    tokens[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  return tokens;
}

// [foreground, background, minimum]
const TEXT = 4.5;
const UI = 3;
const PAIRS = [
  ["foreground", "background", TEXT],
  ["foreground", "card", TEXT],
  ["foreground-secondary", "background", TEXT],
  ["foreground-secondary", "card", TEXT],
  ["foreground-secondary", "muted", TEXT],
  ["foreground-secondary", "surface-tint", TEXT],
  ["muted-foreground", "background", TEXT],
  ["muted-foreground", "card", TEXT],
  ["muted-foreground", "muted", TEXT],
  ["muted-foreground", "surface-tint", TEXT],
  ["muted-foreground", "brand-soft", TEXT],
  ["card-foreground", "card", TEXT],
  ["popover-foreground", "popover", TEXT],
  ["primary-foreground", "primary", TEXT],
  ["secondary-foreground", "secondary", TEXT],
  ["accent-foreground", "accent", TEXT],
  ["brand-foreground", "brand", TEXT],
  ["brand-foreground", "brand-hover", TEXT],
  ["field-border", "background", UI],
  ["field-border", "card", UI],
  ["ring", "background", UI],
  ["ring", "card", UI],
];
// Brand text: light theme uses brand-hover for small text, brand for links/hover.
const THEME_PAIRS = {
  ":root": [["brand", "background", TEXT], ["brand-hover", "background", TEXT], ["brand-hover", "brand-soft", TEXT]],
  ".dark": [["brand", "background", TEXT], ["brand", "card", TEXT], ["brand", "brand-soft", TEXT], ["brand-hover", "background", TEXT]],
};

for (const theme of [":root", ".dark"]) {
  test(`token pairs reach WCAG contrast in ${theme}`, () => {
    const css = read(path.join(ROOT, "app/globals.css"));
    const light = parseTokens(css, ":root");
    const tokens = theme === ":root" ? light : { ...light, ...parseTokens(css, ".dark") };
    const failures = [];
    for (const [fg, bg, min] of [...PAIRS, ...THEME_PAIRS[theme]]) {
      assert.ok(tokens[fg] && tokens[bg], `missing token --${fg} or --${bg}`);
      const ratio = contrast(tokens[fg], tokens[bg]);
      if (ratio < min) failures.push(`${fg} on ${bg}: ${ratio.toFixed(2)} < ${min}`);
    }
    assert.deepEqual(failures, []);
  });
}

module.exports = { findTextOpacity, findPartialOpacity, contrast };

// --- 5. Layout hierarchy (A9) ----------------------------------------------
test("centred section headings centre their width-constrained title", () => {
  const src = read(path.join(ROOT, "src/components/site/section-heading.tsx"));
  const titleBlock = src.slice(src.indexOf("<TitleTag"), src.indexOf("</TitleTag>"));
  assert.match(titleBlock, /isCentered \? "mx-auto"/, "a max-w title without mx-auto sits left of its centred eyebrow");
});

test("every AI-agent use case belongs to exactly one labelled group", () => {
  const { groups } = JSON.parse(read(path.join(ROOT, "src/data/agent-use-case-groups.json")));
  const listed = groups.flatMap((g) => g.slugs);
  assert.equal(new Set(listed).size, listed.length, "a use case is listed in two groups");
  for (const locale of ["fr", "en", "de", "es", "pt"]) {
    const solutions = JSON.parse(read(path.join(ROOT, `src/translations/${locale}/solutions.json`)));
    const agents = Object.entries(solutions)
      .filter(([, s]) => s && typeof s === "object" && s.hero && s.product === "ai-agents")
      .map(([slug]) => slug)
      .sort();
    assert.deepEqual([...listed].sort(), agents, `${locale}: groups must list every ai-agents solution`);
    const labels = JSON.parse(read(path.join(ROOT, `src/translations/${locale}/ai-agents.json`))).UseCases?.Groups || {};
    for (const g of groups) assert.ok(labels[g.id], `${locale}: UseCases.Groups.${g.id} missing`);
  }
});

test("home page shows a single trust strip", () => {
  const src = read(path.join(ROOT, "app/[locale]/page.tsx"));
  assert.equal((src.match(/\bt\.facts\.map\(/g) || []).length, 1, "facts rendered twice");
  assert.doesNotMatch(src, /\bt\.trust\.map\(/, "second trust strip repeats the facts");
});

// --- 6. Mobile layout conflicts (A10) --------------------------------------
test("floating controls share the bottom dock instead of fixed offsets", () => {
  const css = read(path.join(ROOT, "app/globals.css"));
  for (const cls of ["dock-left", "dock-right", "dock-center", "dock-above-right"]) {
    assert.match(css, new RegExp(`\\.${cls}\\s*\\{[^}]*position:\\s*fixed`), `.${cls} missing`);
  }
  assert.match(css, /footer\[role="contentinfo"\]\s*\{[^}]*padding-bottom:\s*var\(--dock-reserve\)/, "footer must reserve the dock height");
  const slots = {
    "src/components/CookieConsent.tsx": "dock-left",
    "src/components/WhatsAppButton.tsx": "dock-right",
    "src/components/StickyMobileCta.tsx": "dock-center",
    "src/components/ui/back-to-top.tsx": "dock-above-right",
  };
  for (const [file, cls] of Object.entries(slots)) {
    const src = read(path.join(ROOT, file));
    assert.ok(src.includes(cls), `${file} must use .${cls}`);
    assert.doesNotMatch(src, /\bfixed\b[^"`]*\b(?:sm:)?(?:bottom|left|right)-(?:[1-9]|\[)/, `${file}: ad-hoc fixed offset`);
    assert.doesNotMatch(src, /style=\{\{\s*bottom:/, `${file}: inline bottom offset`);
  }
});

test("controls hidden with opacity are also removed from the tab order", () => {
  const offenders = [];
  for (const f of files) {
    if (!f.endsWith(".tsx")) continue;
    const src = read(f);
    for (const m of src.matchAll(/:\s*"([^"]*)"/g)) {
      const cls = m[1];
      if (/\bopacity-0\b/.test(cls) && /\bpointer-events-none\b/.test(cls) && !/\binvisible\b/.test(cls)) {
        offenders.push(`${rel(f)}:${lineOf(src, m.index)}`);
      }
    }
  }
  assert.deepEqual(offenders, [], "add `invisible` so the hidden control cannot take focus");
});

test("breadcrumbs never cut a word", () => {
  const { shortenAtWord } = require("../src/lib/shortenAtWord");
  const labels = [
    "Politique d'usage de l'IA : clauses de gouvernance pour les fiduciaires",
    "Évaluer la qualité des assistants IA : tests, scoring et régression",
    "Datenschutzkonforme KI-Assistenten für Treuhandunternehmen",
    "Kurz",
  ];
  for (const label of labels) {
    for (const max of [12, 20, 38, 56]) {
      const out = shortenAtWord(label, max);
      if (out === label) continue;
      assert.ok(out.endsWith("…"), out);
      const kept = out.slice(0, -1);
      assert.ok(label.startsWith(kept), out);
      assert.ok(/[\s,;:.–—-]/.test(label.charAt(kept.length)) || label.charAt(kept.length) === "", `${out} cuts a word`);
      assert.ok(out.length <= max, out);
    }
  }
  const src = read(path.join(ROOT, "src/components/navigation/Breadcrumbs.tsx"));
  assert.doesNotMatch(src, /\btruncate\b/, "CSS truncate cuts labels mid-word");
  assert.doesNotMatch(src, /\.slice\(0,\s*maxLabelChars/, "character slicing cuts labels mid-word");
});

test("headings and body text never break inside a word without a hyphen", () => {
  const css = read(path.join(ROOT, "app/globals.css"));
  const withoutUtility = css.replace(/\.break-anywhere\s*\{[^}]*\}/, "");
  assert.doesNotMatch(withoutUtility, /overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(css, /word-break:\s*break-(?:all|word)/);
  assert.match(css, /@media \(max-width: 639px\)\s*\{\s*h1,\s*h2,\s*h3\s*\{[^}]*hyphens:\s*auto/);
});

// --- 7. Performance: one hero variant, content visible through hydration (A14)
test("art-directed hero images never preload the desktop file on mobile", () => {
  const src = read(path.join(ROOT, "src/components/media/ResponsiveImage.tsx"));
  const artDirected = src.slice(src.indexOf("const common"));
  assert.match(artDirected, /getImageProps/, "both <picture> sources must be optimised");
  assert.doesNotMatch(artDirected, /<Image\b/, "next/image inside <picture> preloads its own src whatever the media query");
  assert.doesNotMatch(artDirected, /getImageProps\(\{[^}]*\bpriority\b/, "priority would add an unscoped preload");
  const preloads = artDirected.match(/<link[\s\S]*?\/>/g) || [];
  assert.equal(preloads.length, 2);
  for (const link of preloads) assert.match(link, /media=\{(?:MOBILE|DESKTOP)_MEDIA\}/, "each preload must be media-scoped");
});

test("content wrapper remains visible before and after hydration without client JavaScript", () => {
  const src = read(path.join(ROOT, "src/components/motion/reveal.tsx"));
  assert.doesNotMatch(src, /"use client"|useState|useEffect|IntersectionObserver|opacity|transform|style=/);
  assert.match(src, /<div className=\{cn\(className\)\}>\{children\}<\/div>/);
  const importers = files.filter((f) => /from "framer-motion"/.test(read(f))).map(rel);
  assert.deepEqual(importers, [], "framer-motion adds ~40 KB to every page that reveals content");
});

test("mobile hyphenation is limited to long words", () => {
  const css = read(path.join(ROOT, "app/globals.css"));
  for (const block of css.match(/[^{}]*\{[^{}]*hyphens:\s*auto[^{}]*\}/g) || []) {
    if (/\.hyphenate\b/.test(block)) continue;
    assert.match(block, /hyphenate-limit-chars:\s*1\d/, `short words would be hyphenated: ${block.trim().slice(0, 60)}`);
  }
});

// Visual unity (25.12.2026): colours come from the design tokens only, never
// from Tailwind's default palette (no one-off pill or icon colours).
test("no Tailwind palette colours outside the design tokens", () => {
  const PALETTE = /\b(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|shadow)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3}\b/g;
  const hits = [];
  for (const dir of SCAN_DIRS) {
    for (const file of walk(path.join(ROOT, dir))) {
      if (!file.endsWith(".tsx")) continue;
      const src = fs.readFileSync(file, "utf8");
      for (const m of src.matchAll(PALETTE)) hits.push(`${path.relative(ROOT, file)}: ${m[0]}`);
    }
  }
  assert.deepEqual(hits, []);
});

// Homepage content must not disappear after hydration while the user scrolls
// or tabs into a service card. Ordinary server-rendered wrappers preserve the layout.
test("home keeps service and product content visible without scroll-triggered hydration", () => {
  const src = read(path.join(ROOT, "app/[locale]/page.tsx"));
  assert.doesNotMatch(src, /components\/motion\/reveal|<Reveal\b|\bopacity-0\b/);
  assert.match(src, /t\.productsTitle/);
  assert.match(src, /t\.servicesTitle/);
});


test("homepage exposes the complete catalogue and product cards avoid unsupported promises", () => {
  const home = read(path.join(ROOT, "app/[locale]/page.tsx"));
  const catalog = read(path.join(ROOT, "app/[locale]/products/page.tsx"));
  assert.match(home, /getNavData\(locale as Locale\)\.labels\.allProducts/);
  assert.match(home, /href=\{\x60\$\{localePrefix\}\/products\/\x60\}/);
  assert.match(catalog, /PRODUCTS\.map/);
  assert.doesNotMatch(catalog, /complete data sovereignty|souveraineté complète|vollständige[nr]? Datensouveränität|soberanía completa|soberania completa|automatic replies|réponses automatiques|automatische Antworten|respuestas automáticas|respostas automáticas/i);
});
