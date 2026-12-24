/**
 * Guard (A11): every catalogue entry appears in the navigation data, the
 * footer and the AI index (public/llms.txt). The built hubs and menus are
 * checked again on the rendered HTML by scripts/check-built-site.mjs.
 */
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

import { CATALOGUE, PRODUCTS, SERVICES, getNavData } from "./catalogue.ts";
import { locales } from "./i18n-locales.ts";

const ROOT = process.cwd();

test("catalogue entries are complete, unique and use canonical paths", () => {
  const ids = new Set<string>();
  for (const entry of CATALOGUE) {
    assert.ok(!ids.has(entry.id), `duplicate ${entry.id}`);
    ids.add(entry.id);
    assert.match(entry.path, /^\/(products|services)\/[a-z0-9-]+\/$/, entry.path);
    assert.ok(fs.existsSync(path.join(ROOT, "app/[locale]", entry.path, "page.tsx")), `${entry.path} has no page`);
    for (const locale of locales) {
      assert.ok(entry.title[locale]?.trim(), `${entry.id}: title ${locale}`);
      assert.ok(entry.description[locale]?.trim(), `${entry.id}: description ${locale}`);
    }
  }
  // Every product/service page on disk is in the catalogue.
  for (const kind of ["products", "services"]) {
    for (const dir of fs.readdirSync(path.join(ROOT, "app/[locale]", kind), { withFileTypes: true })) {
      if (!dir.isDirectory()) continue;
      assert.ok(
        CATALOGUE.some((entry) => entry.path === `/${kind}/${dir.name}/`),
        `/${kind}/${dir.name}/ is missing from src/lib/catalogue.ts`,
      );
    }
  }
});

test("navigation lists every catalogue entry in every locale", () => {
  for (const locale of locales) {
    const nav = getNavData(locale);
    assert.deepEqual(nav.products.map((p) => p.href), PRODUCTS.map((p) => p.path));
    assert.deepEqual(nav.services.map((p) => p.href), SERVICES.map((p) => p.path));
  }
});

test("footer and products hub are generated from the catalogue", () => {
  const footer = fs.readFileSync(path.join(ROOT, "app/[locale]/shared/footer.tsx"), "utf8");
  assert.match(footer, /PRODUCTS\.map\(/);
  assert.match(footer, /SERVICES\.map\(/);
  assert.doesNotMatch(footer, /\/products\/[a-z-]+\//, "hard-coded product link in the footer");
  const hub = fs.readFileSync(path.join(ROOT, "app/[locale]/products/page.tsx"), "utf8");
  assert.match(hub, /PRODUCTS\.map\(/);
  const layout = fs.readFileSync(path.join(ROOT, "app/[locale]/layout.tsx"), "utf8");
  assert.match(layout, /getNavData\(/);
});

test("the AI index (llms.txt) links every product and service", () => {
  const llms = fs.readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
  for (const entry of CATALOGUE) {
    assert.ok(llms.includes(`(https://houle.ai/en${entry.path})`), `llms.txt misses ${entry.path}`);
  }
});
