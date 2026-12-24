/**
 * Guard (A8): one FAQ implementation, server-rendered with native
 * <details>/<summary>, answers present in the HTML without JavaScript, and
 * exactly one FAQPage JSON-LD that repeats the visible text. The built pages
 * are checked the same way by scripts/check-built-site.mjs.
 */
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import PageFaq from "./PageFaq";
import { extractFaq } from "../../../scripts/lib/faq-html.mjs";

const ROOT = process.cwd();
const items = [
  { question: "Où sont hébergées les données ?", answer: "En Suisse, chez un hébergeur choisi avec vous & documenté." },
  { question: "Combien de temps dure un pilote <test> ?", answer: "Quelques semaines, selon le cas « réel »." },
];

for (const variant of [{}, { compact: true }, { columns: true, subtitle: "Sous-titre" }]) {
  test(`PageFaq ${JSON.stringify(variant)}: visible text equals the single FAQPage JSON-LD`, () => {
    const html = renderToStaticMarkup(
      React.createElement(PageFaq, { title: "FAQ", items, nonce: "n", ...variant }),
    );
    const { visible, schemas } = extractFaq(html);
    assert.equal(schemas.length, 1, "exactly one FAQPage");
    assert.deepEqual(visible, items, "questions and answers in the raw HTML, in order");
    assert.deepEqual(
      schemas[0].mainEntity.map((q: { name: string; acceptedAnswer: { text: string } }) => ({
        question: q.name,
        answer: q.acceptedAnswer.text,
      })),
      items,
    );
    // "<" never reaches the script body raw (a "</script>" in a text cannot end it).
    assert.doesNotMatch(html.match(/<script[^>]*>([\s\S]*?)<\/script>/)![1], /</);
    // Closed by default but never removed from the DOM.
    assert.doesNotMatch(html, /<details[^>]*\sopen/);
    assert.doesNotMatch(html, /<(details|p)\b[^>]*\b(hidden|display:\s*none)/);
  });
}

test("no FAQ at all when there are no entries (no orphan FAQPage)", () => {
  const html = renderToStaticMarkup(React.createElement(PageFaq, { title: "FAQ", items: [] }));
  assert.equal(html, "");
});

function walk(dir: string, out: string[] = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(tsx?|jsx?)$/.test(entry.name) && !/\.test\./.test(entry.name)) out.push(full);
  }
  return out;
}

test("PageFaq is the only place that renders FAQ items or builds FAQPage", () => {
  const files = [...walk(path.join(ROOT, "app")), ...walk(path.join(ROOT, "src"))];
  const rel = (f: string) => path.relative(ROOT, f);
  const offenders: string[] = [];
  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    const name = rel(file);
    const own = name === "src/components/seo/PageFaq.tsx" || name === "src/lib/structuredData.ts";
    if (!own && /<details[^>]*data-faq|buildFAQPage\(/.test(src)) offenders.push(`${name}: FAQ markup or schema outside PageFaq`);
    if (name !== "src/lib/structuredData.ts" && /["']FAQPage["']/.test(src)) offenders.push(`${name}: hand-written FAQPage`);
    if (/from ["']@\/src\/components\/FAQ["']/.test(src)) offenders.push(`${name}: client-side FAQ component`);
  }
  assert.deepEqual(offenders, []);
});
