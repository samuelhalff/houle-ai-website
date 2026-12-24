/**
 * Guard (A13): the three legal documents exist in every locale with the
 * same structure as English, are rendered by LegalDocument (no hard-coded
 * English page) and get route-specific canonical and hreflang alternates.
 */
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const LOCALES = ["fr", "en", "de", "es", "pt"];
const DOCS = { Terms: "terms", Privacy: "privacy", Cookies: "cookies" } as const;
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("every locale has the three documents, non-empty, translated", () => {
  const en = JSON.parse(read("src/translations/en/legal.json"));
  for (const locale of LOCALES) {
    const legal = JSON.parse(read(`src/translations/${locale}/legal.json`));
    for (const key of Object.keys(DOCS)) {
      const doc = legal[key];
      assert.ok(doc?.Title && doc?.MetaTitle && doc?.MetaDescription, `${locale}.${key}: header`);
      assert.ok(doc.Sections.length > 0, `${locale}.${key}: sections`);
      assert.equal(doc.Sections.length, en[key].Sections.length, `${locale}.${key}: section count`);
      if (locale !== "en") assert.notEqual(doc.Title, en[key].Title, `${locale}.${key}: untranslated title`);
      for (const section of doc.Sections) {
        assert.ok(section.Title && section.Blocks.length, `${locale}.${key}: empty section`);
      }
    }
  }
});

test("the three routes use LegalDocument and legalMetadata", () => {
  for (const [key, slug] of Object.entries(DOCS)) {
    const src = read(`app/[locale]/legal/${slug}/page.tsx`);
    assert.match(src, new RegExp(`documentKey="${key}"`), `${slug}: not rendered by LegalDocument`);
    assert.match(src, new RegExp(`legalMetadata\\(props\\.params, "${key}"\\)`), `${slug}: metadata`);
  }
  const doc = read("app/[locale]/legal/LegalDocument.tsx");
  assert.match(doc, /getPageMetadata\(resolved, ROUTES\[key\]\)/, "canonical/alternates per route");
  for (const slug of Object.values(DOCS)) assert.match(doc, new RegExp(`"/legal/${slug}"`));
});
