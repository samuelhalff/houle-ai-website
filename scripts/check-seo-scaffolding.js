#!/usr/bin/env node
/**
 * Blocking check: no article (any locale) carries prompt scaffolding
 * ("search intent", keyword lists, related queries). `--apply` strips the
 * offending lines once; generation itself is never silently repaired.
 */
const fs = require("fs");
const path = require("path");
const { articleScaffolding, stripScaffolding } = require("./lib/seoScaffolding");

const ROOT = path.resolve(__dirname, "..");
const LOCALES = ["fr", "en", "de", "es", "pt"];
const FIELDS = ["title", "description", "content"];

function scan({ apply = false } = {}) {
  const problems = [];
  for (const locale of LOCALES) {
    const file = path.join(ROOT, "src", "translations", locale, "ressources.json");
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    const articles = data.Articles || [];
    let changed = false;
    for (const a of Array.isArray(articles) ? articles : Object.values(articles)) {
      if (apply) {
        for (const f of FIELDS) {
          const next = stripScaffolding(a[f]);
          if (next !== a[f]) { a[f] = next; changed = true; }
        }
        for (const item of a.faq || []) {
          for (const k of ["q", "a"]) {
            const next = stripScaffolding(item[k]);
            if (next !== item[k]) { item[k] = next; changed = true; }
          }
        }
      }
      for (const p of articleScaffolding(a)) problems.push(`${locale}/${a.slug}: ${p}`);
    }
    if (changed) fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  }
  return problems;
}

if (require.main === module) {
  const problems = scan({ apply: process.argv.includes("--apply") });
  if (problems.length) {
    console.error(`SEO scaffolding in articles:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  console.log("No SEO scaffolding in articles.");
}

module.exports = { scan };
