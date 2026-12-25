#!/usr/bin/env node
/**
 * Real modification dates: page dates (sitemap lastmod, home FAQ and solution
 * "last updated", llms-full.txt) come from dated content records, never from
 * the build date; a content change without a new date fails; two builds on
 * different days give the same dates; a record change moves only its pages.
 */
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadTs } = require("./lib/loadTs");
const { staleRecords } = require("./content-revisions.js");

const ROOT = path.resolve(__dirname, "..");
const revisions = loadTs(path.join(ROOT, "src/data/content-revisions.ts"));
const data = require(path.join(ROOT, "src/data/content-revisions.json"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

/** Runs fn with Date frozen at `iso` (constructor without argument and Date.now). */
function atDate(iso, fn) {
  const RealDate = Date;
  const fixed = new RealDate(iso).getTime();
  class FrozenDate extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [fixed]));
    }
    static now() {
      return fixed;
    }
  }
  global.Date = FrozenDate;
  try {
    return fn();
  } finally {
    global.Date = RealDate;
  }
}

const snapshot = () => {
  const pages = ["/", "/products", "/contact", "/solutions", "/solutions/any-slug", ...revisions.CONTENT_PAGES];
  return pages.map((p) => {
    const d = revisions.pageRevision(p);
    return [p, d, d && revisions.formatRevision("fr", d), d && revisions.formatRevision("de", d, "month")];
  });
};

describe("content revision dates", () => {
  it("every record carries a valid date that is not in the future", () => {
    const today = new Date().toISOString().slice(0, 10);
    for (const [id, r] of Object.entries(data.records)) {
      assert.match(r.date, /^\d{4}-\d{2}-\d{2}$/, id);
      assert.ok(!Number.isNaN(Date.parse(r.date)), id);
      assert.ok(r.date <= today, `${id}: future date ${r.date}`);
    }
  });

  it("no content changed without a new revision date", () => {
    const stale = staleRecords();
    assert.deepEqual(
      stale.map((s) => s.id),
      [],
      "run node scripts/content-revisions.js --write if the change is substantive",
    );
  });

  it("two builds on different days give identical dates", () => {
    const a = atDate("2026-12-24T08:00:00Z", snapshot);
    const b = atDate("2027-03-15T22:00:00Z", snapshot);
    assert.deepEqual(a, b);
  });

  it("a record change moves only the pages that depend on it", () => {
    const before = Object.fromEntries(snapshot().map(([p, d]) => [p, d]));
    const original = data.records["ns:solutions"].date;
    data.records["ns:solutions"].date = "2026-12-23";
    try {
      const after = Object.fromEntries(snapshot().map(([p, d]) => [p, d]));
      for (const p of Object.keys(before)) {
        const affected = p === "/solutions" || p.startsWith("/solutions/");
        assert.equal(after[p] !== before[p], affected, p);
      }
    } finally {
      data.records["ns:solutions"].date = original;
    }
  });

  it("every sitemap page has a dated record", () => {
    const src = read("app/sitemap.xml/route.ts");
    const listed = [...src.matchAll(/^\s+"(\/[a-z/-]*)",?$/gm)].map((m) => m[1]);
    assert.ok(listed.length >= 16, `parsed ${listed.length} paths`);
    for (const p of listed) assert.ok(revisions.pageRevision(p), `${p} has no content record`);
  });

  it("each legal document has its own hashed record, shown on the page and used as lastmod", () => {
    const docs = { Terms: "/legal/terms", Privacy: "/legal/privacy", Cookies: "/legal/cookies" };
    const ids = new Set();
    for (const [section, route] of Object.entries(docs)) {
      const ids_ = data.pages[route];
      assert.equal(ids_.length, 1, `${route}: one record`);
      const record = data.records[ids_[0]];
      assert.equal(record.section, section, `${route}: record of its own document`);
      assert.deepEqual(record.namespaces, ["legal"]);
      assert.ok(record.hash, `${route}: text hashed, a change without a new date fails`);
      ids.add(ids_[0]);
    }
    assert.equal(ids.size, 3, "no record shared between legal documents");
    const src = read("app/[locale]/legal/LegalDocument.tsx");
    assert.match(src, /recordRevision\(LEGAL_RECORDS\[documentKey\]\)/, "displayed date comes from the record");
    for (const [section, route] of Object.entries(docs)) {
      assert.match(src, new RegExp(`${section}: "${data.pages[route][0]}"`), `${section} shows its sitemap record`);
    }
    assert.equal(fs.existsSync(path.join(ROOT, "app/[locale]/legal/constants.ts")), false, "no second source of legal dates");
  });

  it("date-bearing outputs never read the clock", () => {
    for (const file of [
      "app/sitemap.xml/route.ts",
      "app/[locale]/page.tsx",
      "app/[locale]/solutions/[useCase]/page.tsx",
      "src/lib/public-pages.ts",
      "src/lib/llms-full.ts",
      "src/data/content-revisions.ts",
    ]) {
      assert.doesNotMatch(read(file), /new Date\(\)|Date\.now\(/, file);
    }
    assert.doesNotMatch(read("app/[locale]/solutions/[useCase]/page.tsx"), /lastUpdatedDate: "/, "hardcoded solution date");
  });
});
