#!/usr/bin/env node
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const productPages = [
  "app/[locale]/products/ai-agents/page.tsx",
  "app/[locale]/products/chat-website/page.tsx",
  "app/[locale]/products/outlook-addin/page.tsx",
  "app/[locale]/products/swiss-gpt/page.tsx",
  "app/[locale]/products/word-addin/page.tsx",
];

describe("product structured data", () => {
  it("does not emit incomplete Product rich-result markup", () => {
    for (const relativePath of productPages) {
      const source = fs.readFileSync(path.join(ROOT, relativePath), "utf8");
      assert.doesNotMatch(
        source,
        /buildProductSchema\(/,
        `${relativePath} emits Product markup without verified offer data`,
      );
    }
  });
});

describe("sitewide entities (default of 25.12.2026 and after2 scorings)", () => {
  const { loadTs, stubTs } = require("./lib/loadTs");
  // i18n.ts is ESM-only (import.meta); the generators only need the locale list.
  stubTs(path.join(ROOT, "src/lib/i18n.ts"), { locales: ["fr", "en", "de", "es", "pt"], defaultLocale: "fr" });
  const meta = loadTs(path.join(ROOT, "src/lib/metadata.ts"));
  const sd = loadTs(path.join(ROOT, "src/lib/structuredData.ts"));
  const deepKeys = (o, out = []) => {
    if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) out.push(k), deepKeys(v, out);
    return out;
  };

  it("LocalBusiness declares no opening hours (no published source)", () => {
    const keys = deepKeys(meta.generateLocalBusinessStructuredData());
    assert.deepEqual(keys.filter((k) => /^openingHours/i.test(k)), []);
    for (const file of ["src/lib/metadata.ts", "src/lib/structuredData.ts", "app/layout.tsx"]) {
      assert.doesNotMatch(fs.readFileSync(path.join(ROOT, file), "utf8"), /openingHours\w*\s*:/, file);
    }
  });

  it("both #organization records state the same facts", () => {
    const a = meta.generateOrganizationStructuredData();
    const b = sd.buildOrganizationSchema();
    assert.equal(a["@id"], b["@id"]);
    for (const key of ["name", "legalName", "foundingDate", "taxID", "description", "url", "email"]) {
      if (key in a || key in b) assert.deepEqual(a[key], b[key], key);
    }
  });

  it("sitewide service entities point to the page's language", () => {
    for (const locale of ["fr", "de", "es", "pt", "en"]) {
      const text = JSON.stringify([meta.generateEnterpriseGPTServiceStructuredData(locale), meta.generateSwissAIIntegrationStructuredData(locale)]);
      for (const url of text.match(/https:\/\/houle\.ai\/[a-z]{2}\//g)) assert.equal(url, `https://houle.ai/${locale}/`, `${locale}: ${url}`);
    }
    assert.match(fs.readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8"), /generateEnterpriseGPTServiceStructuredData\(currentLocale\)[\s\S]*generateSwissAIIntegrationStructuredData\(currentLocale\)/);
  });

  it("offer catalogs list AI agents and the chat-managed website", () => {
    for (const entity of [meta.generateLocalBusinessStructuredData(), sd.buildOrganizationSchema()]) {
      const names = JSON.stringify(entity.hasOfferCatalog);
      assert.match(names, /"AI agents"/);
      assert.match(names, /"Chat-managed website"/);
      assert.match(names, /ChatGPT or Claude subscription is separate/);
    }
  });

  it("chat-website offers carry the separate AI subscription", () => {
    const tier = { name: "Essential", includes: "Site.", setup: "Setup", monthly: "Monthly", alternative: "Or 24 × 79.", tier: { setupChf: 990, monthlyChf: 29, alternative: { setupChf: 0, monthlyChf: 79, commitmentMonths: 24 } } };
    const schema = sd.buildChatWebsiteServiceSchema({ name: "Site", description: "d", url: "https://houle.ai/fr/products/chat-website/", tiers: [tier], conditions: "Abonnement séparé." });
    for (const offer of schema.offers) assert.match(offer.description, /Abonnement séparé\.$/);
    assert.match(fs.readFileSync(path.join(ROOT, "app/[locale]/products/chat-website/page.tsx"), "utf8"), /conditions: withChatConditions\("", s\("Pricing\.Subscription"\)\)/);
  });
});

describe("sitemap dates and breadcrumbs (after2 scorings, 25.12.2026)", () => {
  const { loadTs } = require("./lib/loadTs");
  const dates = loadTs(path.join(ROOT, "src/lib/sitemap-dates.ts"));

  it("the resources hub is dated by its newest listed article", () => {
    const articles = [{ path: "/ressources/articles/a", date: "2026-11-19" }, { path: "/ressources/articles/b", date: "2026-12-10" }, { path: "/ressources/articles/c", date: "2026-10-01", updated: "2026-12-03" }];
    const listing = dates.listingDateOf(articles);
    assert.equal(listing, "2026-12-10");
    assert.ok(dates.lastmodFor({ path: "/ressources" }, listing) >= "2026-12-10");
    assert.equal(dates.lastmodFor({ path: "/ressources/articles/c", date: "2026-10-01", updated: "2026-12-03" }), "2026-12-03");
    assert.match(fs.readFileSync(path.join(ROOT, "app/sitemap.xml/route.ts"), "utf8"), /lastmodFor\(pObj, listingDate\)/);
  });

  it("article breadcrumbs lead to the listed hub, not the unlisted /ressources/articles/", () => {
    const src = fs.readFileSync(path.join(ROOT, "app/[locale]/ressources/articles/[slug]/page.tsx"), "utf8");
    assert.doesNotMatch(src, /item: `\$\{baseUrl\}\/\$\{locale\}\/ressources\/articles\/`/);
    assert.match(src, /skipSegments=\{\["articles"\]\}/);
    const sitemap = fs.readFileSync(path.join(ROOT, "app/sitemap.xml/route.ts"), "utf8");
    assert.doesNotMatch(sitemap, /"\/ressources\/articles",/, "if the index becomes a listed page, restore the crumb");
  });
});
