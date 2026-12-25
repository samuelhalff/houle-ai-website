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
  it("LocalBusiness publishes the confirmed weekday hours", () => {
    const local = meta.generateLocalBusinessStructuredData();
    assert.deepEqual(local.openingHours, ["Mo-Fr 09:00-18:00"]);
    assert.deepEqual(local.openingHoursSpecification, {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "18:00",
    });
  });

  it("Swiss GPT distinguishes managed Azure hosting from customer deployments", () => {
    const gpt = meta.generateEnterpriseGPTServiceStructuredData();
    const llms = fs.readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
    const listing = llms.split("\n").find((line) => line.includes("Swiss GPT,"));
    for (const text of [gpt.description, listing]) {
      assert.match(text, /managed service is hosted exclusively on Microsoft Azure Switzerland/);
      assert.match(text, /open-source models on their own servers or with another Swiss host/);
    }
    const hosting = gpt.description.slice(gpt.description.indexOf("The managed service"));
    assert.match(hosting, /complete data sovereignty over the model and data hosted there/);
    assert.match(hosting, /external web searches may send query terms to another service/);
    assert.ok(listing.endsWith(hosting), "the AI index must include the same scope and search exception as the service");
    assert.match(gpt.hasOfferCatalog.itemListElement[0].itemOffered.description, /managed service.*Azure/);
    assert.ok(gpt.serviceType.includes("Data Sovereignty"));
    assert.ok(gpt.serviceType.includes("nLPD/GDPR Compliance"));
    assert.equal(gpt.hasOfferCatalog.itemListElement.length, 2);
  });

  it("both #organization records state the same facts", () => {
    const a = meta.generateOrganizationStructuredData();
    const b = sd.buildOrganizationSchema();
    assert.equal(a["@id"], b["@id"]);
    assert.equal(a.foundingDate, "2024-01-01");
    assert.deepEqual(a.areaServed, b.areaServed);
    assert.deepEqual(a.areaServed.map(({ name }) => name), ["Geneva", "Lausanne", "Zürich", "Bern", "Switzerland"]);
    for (const key of ["name", "legalName", "foundingDate", "taxID", "description", "url", "email"]) {
      if (key in a || key in b) assert.deepEqual(a[key], b[key], key);
    }
  });

  it("every reference to #organization uses its name « houle.ai »", () => {
    const files = [];
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(tsx?|js)$/.test(e.name) && !/\.test\./.test(e.name)) files.push(f); } };
    walk(path.join(ROOT, "app")); walk(path.join(ROOT, "src"));
    let refs = 0;
    for (const f of files) {
      const src = fs.readFileSync(f, "utf8");
      for (const m of src.matchAll(/#organization`?,?\s*\n\s*name:\s*("[^"]*"|[A-Za-z_.]+)/g)) {
        refs++;
        assert.ok(m[1] === '"houle.ai"' || !m[1].startsWith('"'), `${path.relative(ROOT, f)}: #organization named ${m[1]}`);
      }
    }
    assert.ok(refs >= 2, "article author and publisher found");
  });

  it("no review count and no aggregateRating anywhere (25.12.2026)", () => {
    const files = [];
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(tsx?|js|json)$/.test(e.name) && !/\.test\./.test(e.name)) files.push(f); } };
    walk(path.join(ROOT, "app")); walk(path.join(ROOT, "src"));
    for (const f of files) {
      const src = fs.readFileSync(f, "utf8");
      assert.doesNotMatch(src, /aggregateRating|AggregateRating|reviewCount|ratingCount/, path.relative(ROOT, f));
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
    assert.match(fs.readFileSync(path.join(ROOT, "app/sitemap.xml/route.ts"), "utf8"), /lastmodFor\(pObj, listingDateOf\(articleEntries, locale\), locale\)/);
  });

  it("each translation of an article, and each language's hub, carries its own date", () => {
    const art = { path: "/ressources/articles/x", date: "2026-10-01", updated: "2026-11-01", locales: ["fr", "de"], byLocale: { fr: { date: "2026-10-01", updated: "2026-11-01" }, de: { date: "2026-10-01", updated: "2026-12-25" } } };
    assert.equal(dates.lastmodFor(art, undefined, "fr"), "2026-11-01");
    assert.equal(dates.lastmodFor(art, undefined, "de"), "2026-12-25");
    assert.equal(dates.listingDateOf([art], "de"), "2026-12-25");
    assert.equal(dates.listingDateOf([art], "fr"), "2026-11-01");
    assert.equal(dates.listingDateOf([art], "es"), undefined, "an article not offered in a language does not date its hub");
    // Real data: the sitemap dates each translation from its own record.
    const route = fs.readFileSync(path.join(ROOT, "app/sitemap.xml/route.ts"), "utf8");
    assert.match(route, /byLocale\[locale\] = \{ date: translated\.date, updated: translated\.updated \}/);
  });

  it("article breadcrumbs lead to the listed hub, not the unlisted /ressources/articles/", () => {
    const src = fs.readFileSync(path.join(ROOT, "app/[locale]/ressources/articles/[slug]/page.tsx"), "utf8");
    assert.doesNotMatch(src, /item: `\$\{baseUrl\}\/\$\{locale\}\/ressources\/articles\/`/);
    assert.match(src, /skipSegments=\{\["articles"\]\}/);
    const sitemap = fs.readFileSync(path.join(ROOT, "app/sitemap.xml/route.ts"), "utf8");
    assert.doesNotMatch(sitemap, /"\/ressources\/articles",/, "if the index becomes a listed page, restore the crumb");
  });
});

describe("commercial page consistency", () => {
  const { loadTs } = require("./lib/loadTs");
  const { buildBreadcrumbList, buildServiceSchema } = loadTs(path.join(ROOT, "src/lib/structuredData.ts"));
  const { CHAT_WEBSITE_SUMMARY, CHAT_WEBSITE } = loadTs(path.join(ROOT, "src/data/commercial-facts.ts"));
  it("starts hubs and details with exactly one localised homepage", () => {
    for (const locale of ["fr", "en", "de", "es", "pt"]) {
      const home = { item: `https://houle.ai/${locale}/`, name: require(`../src/translations/${locale}/navbar.json`).Home };
      const hub = { item: home.item + "services/", name: "Services" };
      const page = { item: hub.item + "ai-consulting/", name: "AI" };
      for (const items of [[hub], [hub, page], [home, hub, page]]) {
        const crumbs = buildBreadcrumbList(items).itemListElement;
        assert.equal(crumbs[0].item, home.item);
        assert.equal(crumbs[0].name, home.name);
        assert.equal(crumbs.filter((c) => c.item === home.item).length, 1);
        assert.equal(crumbs.at(-1).item, items.at(-1).item);
      }
    }
  });
  it("gives consulting a service identifier and lists both website payment options", () => {
    const url = "https://houle.ai/fr/services/ai-consulting/";
    assert.equal(buildServiceSchema({ url, serviceType: "Consulting" })["@id"], url + "#service");
    const alt = CHAT_WEBSITE.tiers.find((tier) => tier.alternative).alternative;
    assert.match(CHAT_WEBSITE_SUMMARY, /no setup fee/);
    assert.ok(CHAT_WEBSITE_SUMMARY.includes(`CHF ${alt.monthlyChf} per month for ${alt.commitmentMonths} months`));
  });
});
