#!/usr/bin/env node
/**
 * Content revision dates (src/data/content-revisions.json).
 *
 * Page dates (sitemap lastmod, the home FAQ and solution "last updated"
 * lines) come from content records, never from the build date. A record
 * tied to translation namespaces stores a hash of their rendered text in
 * the five locales (registry tokens filled, so a token-only change is not a
 * revision). When the text changes, the date must move with it:
 *
 *   node scripts/content-revisions.js          check (exit 1 if a hash is stale)
 *   node scripts/content-revisions.js --write  stamp changed records with today's date
 *
 * Records without namespaces ("page:...", copy written in the page source)
 * are dated by hand. Guard: scripts/content-revisions.test.js.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { loadTs } = require("./lib/loadTs");

const ROOT = path.resolve(__dirname, "..");
const FILE = path.join(ROOT, "src", "data", "content-revisions.json");
const LOCALES = ["fr", "en", "de", "es", "pt"];

/**
 * Hash of the namespaces' text in the five locales; with `section`, only that
 * top-level key (one legal document of the "legal" namespace, for example).
 */
function contentHash(namespaces, section) {
  const { fillCommercialDeep } = loadTs(path.join(ROOT, "src", "data", "commercial-facts.ts"));
  const h = crypto.createHash("sha256");
  for (const ns of namespaces) {
    for (const locale of LOCALES) {
      const file = path.join(ROOT, "src", "translations", locale, `${ns}.json`);
      const all = JSON.parse(fs.readFileSync(file, "utf8"));
      const data = fillCommercialDeep(section ? all[section] ?? null : all);
      h.update(`${ns}/${locale}\n${JSON.stringify(data)}\n`);
    }
  }
  return h.digest("hex").slice(0, 16);
}

/** Records whose stored hash no longer matches their content. */
function staleRecords(data = JSON.parse(fs.readFileSync(FILE, "utf8"))) {
  return Object.entries(data.records)
    .filter(([, r]) => r.namespaces)
    .map(([id, r]) => ({ id, record: r, hash: contentHash(r.namespaces, r.section) }))
    .filter((x) => x.hash !== x.record.hash);
}

module.exports = { contentHash, staleRecords, FILE };

if (require.main === module) {
  const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const stale = staleRecords(data);
  if (process.argv.includes("--write")) {
    const today = new Date().toISOString().slice(0, 10);
    for (const s of stale) {
      // A first stamp keeps the date set by hand; later changes move it to today.
      if (s.record.hash) data.records[s.id].date = today;
      data.records[s.id].hash = s.hash;
      console.log(`${s.id}: ${data.records[s.id].date}`);
    }
    fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
  } else if (stale.length) {
    console.error(`Content changed without a new revision date: ${stale.map((s) => s.id).join(", ")}.`);
    console.error("If the change is substantive run node scripts/content-revisions.js --write.");
    process.exit(1);
  } else {
    console.log("content revisions up to date");
  }
}
