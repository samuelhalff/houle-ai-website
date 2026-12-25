/**
 * Guard for the crawler's catalogue check (scripts/check-built-site.mjs):
 * hub content, navigation and footer are checked independently.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { missingCatalogueLinks, pageRegions } from "./lib/catalogue-links.mjs";

const entries = [{ path: "/products/a/" }, { path: "/products/b/" }];
const link = (p) => `<a href="/fr${p}">x</a>`;
const page = ({ nav = entries, main = entries, footer = entries } = {}) =>
  `<body><div><nav class="site-header flex">${nav.map((e) => link(e.path)).join("")}</nav></div>` +
  `<main id="main-content" role="main">${main.map((e) => link(e.path)).join("")}</main>` +
  `<footer role="contentinfo">${footer.map((e) => link(e.path)).join("")}</footer></body>`;

test("regions are split as the layout renders them", () => {
  const r = pageRegions(page({ nav: [entries[0]], main: [entries[1]], footer: [] }));
  assert.match(r.navigation, /\/fr\/products\/a\//);
  assert.doesNotMatch(r.navigation, /\/fr\/products\/b\//);
  assert.match(r.main, /\/fr\/products\/b\//);
  assert.doesNotMatch(r.footer, /href=/);
});

test("a product missing from the hub is reported even if the footer links it", () => {
  const html = page({ main: [entries[0]] });
  assert.deepEqual(missingCatalogueLinks(html, "fr", entries, ["main"]), [{ region: "main", path: "/products/b/" }]);
});

test("a product missing from the navigation is reported even if the footer links it", () => {
  const html = page({ nav: [entries[1]] });
  assert.deepEqual(missingCatalogueLinks(html, "fr", entries, ["navigation", "footer"]), [
    { region: "navigation", path: "/products/a/" },
  ]);
  assert.deepEqual(missingCatalogueLinks(page({ footer: [] }), "fr", entries, ["footer"]).length, 2);
  assert.deepEqual(missingCatalogueLinks(page(), "fr", entries, ["main", "navigation", "footer"]), []);
});

test("the crawler uses the per-region check, not the whole document", () => {
  const src = readFileSync(new URL("./check-built-site.mjs", import.meta.url), "utf8");
  assert.match(src, /missingCatalogueLinks\(html, pageLocale, PRODUCTS, \["main"\]\)/);
  assert.match(src, /missingCatalogueLinks\(html, pageLocale, CATALOGUE, \["navigation", "footer"\]\)/);
  assert.doesNotMatch(src, /html\.includes\(`href="\/\$\{pageLocale\}\$\{entry\.path\}"`\)/);
});
