/**
 * Guard (A13): controls and accessible names follow the page language.
 * No literal (single-language) aria-label, title or screen-reader text in
 * the shared chrome, and the label tables cover the five locales.
 */
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

import { NAV_UI } from "../components/navigation/nav-labels.ts";
import { SHARE_LABELS } from "../components/ui/ShareButtons.tsx";

const ROOT = process.cwd();
const LOCALES = ["fr", "en", "de", "es", "pt"];
const FILES = [
  "app/layout.tsx",
  "app/[locale]/shared/footer.tsx",
  "app/[locale]/contact/page.tsx",
  "app/[locale]/ressources/articles/components/RelatedArticles.tsx",
  "src/components/ui/ShareButtons.tsx",
  "src/components/ui/contact-form.tsx",
  "src/components/seo/PageFaq.tsx",
  ...fs
    .readdirSync(path.join(ROOT, "src/components/navigation"))
    .filter((f) => f.endsWith(".tsx") && f !== "Breadcrumbs.tsx")
    .map((f) => `src/components/navigation/${f}`),
];
// Brand names are the same in every language.
const ALLOWED = new Set(["houle.ai", "houle", "LinkedIn", "WhatsApp", "X"]);

test("no single-language accessible name in the shared chrome", () => {
  const offenders: string[] = [];
  for (const file of FILES) {
    const src = fs.readFileSync(path.join(ROOT, file), "utf8");
    for (const m of src.matchAll(/\b(aria-label|title)="([^"]+)"/g)) {
      if (!ALLOWED.has(m[2])) offenders.push(`${file}: ${m[1]}="${m[2]}"`);
    }
    for (const m of src.matchAll(/className="sr-only">([^<{]+)</g)) {
      offenders.push(`${file}: sr-only "${m[1].trim()}"`);
    }
  }
  assert.deepEqual(offenders, []);
});

test("label tables cover the five locales with the same keys", () => {
  for (const table of [NAV_UI, SHARE_LABELS] as Record<string, Record<string, string>>[]) {
    const keys = Object.keys(table.en).sort();
    for (const locale of LOCALES) {
      assert.deepEqual(Object.keys(table[locale] ?? {}).sort(), keys, locale);
      for (const key of keys) assert.ok(table[locale][key].trim(), `${locale}.${key}`);
      if (locale !== "en") assert.notEqual(table[locale][keys[0]], table.en[keys[0]], `${locale} copies English`);
    }
  }
});
