/**
 * Catalogue links of a built page, region by region (scripts/check-built-site.mjs):
 * the page's main content, the site header navigation and the footer are
 * checked independently, so a link present in one region never hides its
 * absence from another (e.g. a product removed from the hub but still in the
 * footer). Guard: scripts/catalogue-links.test.mjs.
 */

/** HTML between the first match of `start` and the next `end` after it; "" when absent. */
function between(html, start, end) {
  const from = html.search(start);
  if (from === -1) return "";
  const rest = html.slice(from);
  const to = rest.search(end);
  return to === -1 ? "" : rest.slice(0, to);
}

/** The three regions of a page rendered by app/[locale]/layout.tsx. */
export function pageRegions(html) {
  return {
    // <main id="main-content"> … </main>
    main: between(html, /<main\b[^>]*id="main-content"/, /<\/main>/),
    // Site header (NavbarClient: <nav class="site-header …">) up to the main content.
    navigation: between(html, /<nav\b[^>]*class="[^"]*\bsite-header\b/, /<main\b[^>]*id="main-content"/),
    // <footer> … </footer>
    footer: between(html, /<footer\b/, /<\/footer>/),
  };
}

/**
 * Missing catalogue entries per region: [{ region, path }]. `regions` lists
 * the regions that must link every entry; an absent region counts as missing.
 */
export function missingCatalogueLinks(html, locale, entries, regions) {
  const parts = pageRegions(html);
  const out = [];
  for (const region of regions) {
    const part = parts[region];
    for (const entry of entries) {
      if (!part.includes(`href="/${locale}${entry.path}"`)) out.push({ region, path: entry.path });
    }
  }
  return out;
}
