#!/usr/bin/env node
/**
 * Commercial facts parity (src/data/commercial-facts.ts): the visible copy in
 * all five languages, the JSON-LD, /llms-full.txt and public/llms.txt carry
 * the same prices, tiers, alternative arrangement and conditions, and nothing
 * hardcodes an amount outside the registry.
 */
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const { loadTs } = require("./lib/loadTs");
const load = (file) => loadTs(file);
const facts = load(path.join(ROOT, "src/data/commercial-facts.ts"));
const { buildChatWebsiteServiceSchema, buildOrganizationSchema } = load(path.join(ROOT, "src/lib/structuredData.ts"));

const LOCALES = ["fr", "en", "de", "es", "pt"];
/** Namespaces that describe offers: an amount there must be a registry token. */
const OFFER_NS = [
  "chat-website",
  "ai-consulting",
  "ai-agents",
  "swiss-gpt",
  "word-addin",
  "outlook-addin",
  "microsoft-consulting",
  "faq",
  "metadata",
  "home",
  "contact",
  "products",
  "commercial",
];
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const get = (o, key) => key.split(".").reduce((acc, k) => (acc && typeof acc === "object" ? acc[k] : undefined), o);
const strings = (node, out = []) => {
  if (typeof node === "string") out.push(node);
  else if (Array.isArray(node)) node.forEach((x) => strings(x, out));
  else if (node && typeof node === "object") Object.values(node).forEach((x) => strings(x, out));
  return out;
};
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx?|js)$/.test(e.name) && !/\.test\./.test(e.name)) out.push(p);
  }
  return out;
};
const sFor = (locale) => {
  const copy = readJson(`src/translations/${locale}/chat-website.json`);
  return (key) => facts.fillCommercial(String(get(copy, key) ?? ""));
};

describe("commercial facts registry", () => {
  it("has coherent tiers: positive amounts, exactly one recommended tier", () => {
    const tiers = facts.CHAT_WEBSITE.tiers;
    assert.equal(tiers.filter((t) => t.recommended).length, 1);
    for (const t of tiers) assert.ok(t.setupChf > 0 && t.monthlyChf > 0, t.key);
    assert.equal(facts.VAT_INCLUDED, false);
    assert.match(facts.CHAT_WEBSITE.revised, /^\d{4}-\d{2}-\d{2}$/);
  });

  it("formats amounts in Swiss notation", () => {
    assert.equal(facts.formatChf(1900), "CHF 1'900");
    assert.equal(facts.formatChf(79), "CHF 79");
  });

  it("rejects unknown tokens", () => {
    assert.throws(() => facts.fillCommercial("{chat.gold.setup}"));
  });
});

describe("visible copy (5 languages)", () => {
  for (const locale of LOCALES) {
    it(`${locale}: offer namespaces hold no hardcoded amount`, () => {
      for (const ns of OFFER_NS) {
        const file = `src/translations/${locale}/${ns}.json`;
        if (!fs.existsSync(path.join(ROOT, file))) continue;
        for (const text of strings(readJson(file))) {
          assert.doesNotMatch(text, /CHF\s?\d|\d\s?CHF|Fr\.\s?\d/, `${file}: amount outside the registry: "${text.slice(0, 120)}"`);
        }
      }
    });

    it(`${locale}: every tier shows its registry amounts and conditions`, () => {
      const s = sFor(locale);
      for (const t of facts.CHAT_WEBSITE.tiers) {
        assert.ok(s(`Pricing.${t.key}.Name`), `${locale} ${t.key} name`);
        assert.ok(s(`Pricing.${t.key}.Setup`).includes(facts.formatChf(t.setupChf)), `${locale} ${t.key} setup`);
        assert.ok(s(`Pricing.${t.key}.Monthly`).includes(facts.formatChf(t.monthlyChf)), `${locale} ${t.key} monthly`);
        if (t.alternative) {
          const alt = s(`Pricing.${t.key}.Alt`);
          assert.ok(alt.includes(facts.formatChf(t.alternative.monthlyChf)), `${locale} ${t.key} alt amount`);
          assert.ok(alt.includes(String(t.alternative.commitmentMonths)), `${locale} ${t.key} alt commitment`);
        }
      }
      assert.ok(s("Pricing.Options.Text").includes(facts.formatChf(facts.CHAT_WEBSITE.extraLanguageChf)));
      assert.ok(s("Pricing.MonthlyIncludes").includes(String(facts.CHAT_WEBSITE.monthlyHelpMinutes)));
      const months = String(facts.CHAT_WEBSITE.arkAccountingClients.freeMonths);
      assert.ok(s("Pricing.Ark.After").includes(months) && s("Faq.Q6.Answer").includes(months));
      assert.ok(s("Pricing.Recommended"));
    });

    it(`${locale}: no registry token is left unresolved`, () => {
      const dir = path.join(ROOT, "src/translations", locale);
      for (const f of fs.readdirSync(dir)) {
        for (const text of strings(readJson(`src/translations/${locale}/${f}`))) {
          if (!text.includes("{chat.")) continue;
          assert.doesNotMatch(facts.fillCommercial(text), /\{chat\./, `${locale}/${f}`);
        }
      }
    });
  }
});

describe("source code", () => {
  it("pages and libraries do not hardcode prices", () => {
    const files = [...walk(path.join(ROOT, "app")), ...walk(path.join(ROOT, "src/lib")), ...walk(path.join(ROOT, "src/components"))];
    for (const file of files) {
      const src = fs.readFileSync(file, "utf8");
      assert.doesNotMatch(src, /CHF\s?\d|\b(setup|monthly)(Chf)?:\s*\d/, `${path.relative(ROOT, file)} hardcodes a price`);
    }
  });
});

describe("JSON-LD", () => {
  for (const locale of LOCALES) {
    it(`${locale}: chat-website offers match the registry, alternative included`, () => {
      const s = sFor(locale);
      const tiers = facts.chatTierViews(s);
      const schema = buildChatWebsiteServiceSchema({ name: s("Name"), description: s("Hero.Description"), url: "https://houle.ai/x/", tiers });
      const expected = facts.CHAT_WEBSITE.tiers.reduce((n, t) => n + (t.alternative ? 2 : 1), 0);
      assert.equal(schema.offers.length, expected);
      for (const t of facts.CHAT_WEBSITE.tiers) {
        const name = s(`Pricing.${t.key}.Name`);
        const offers = schema.offers.filter((o) => o.name.includes(name));
        const prices = offers.flatMap((o) => o.priceSpecification.map((p) => p.price));
        assert.ok(prices.includes(t.setupChf) && prices.includes(t.monthlyChf), `${locale} ${t.key}`);
        if (t.alternative) {
          const alt = offers.find((o) => o.eligibleDuration);
          assert.equal(alt.eligibleDuration.value, t.alternative.commitmentMonths);
          assert.equal(alt.priceSpecification[0].price, t.alternative.monthlyChf);
        }
        for (const o of offers) for (const p of o.priceSpecification) assert.equal(p.valueAddedTaxIncluded, false);
      }
    });
  }

  it("organization markup uses the registry address, areas and hosting wording", () => {
    const org = buildOrganizationSchema();
    assert.equal(org.address.streetAddress, facts.COMPANY.registeredAddress.streetAddress);
    assert.deepEqual(
      org.areaServed.map((a) => a.name),
      [...facts.COMPANY.areasServed.cities, facts.COMPANY.areasServed.country],
    );
    const json = JSON.stringify(org);
    assert.ok(json.includes(facts.HOSTING.swissGptDescription));
  });
});

describe("exports", () => {
  it("/llms-full.txt carries every tier, the recommendation, the alternative and the conditions", async () => {
    const { publicPages } = load(path.join(ROOT, "src/lib/public-pages.ts"));
    for (const locale of ["fr", "en"]) {
      const page = (await publicPages(locale)).find((p) => p.path === facts.CHAT_WEBSITE.path);
      const body = page.body();
      const s = sFor(locale);
      for (const t of facts.CHAT_WEBSITE.tiers) {
        const name = s(`Pricing.${t.key}.Name`);
        const line = body.split("\n").find((l) => l.startsWith(`- **${name}`));
        assert.ok(line, `${locale}: tier line ${name}`);
        assert.ok(line.includes(facts.formatChf(t.setupChf)) && line.includes(facts.formatChf(t.monthlyChf)), line);
        assert.equal(line.includes(s("Pricing.Recommended")), t.recommended, `${locale}: recommendation on ${name}`);
        if (t.alternative) assert.ok(line.includes(s(`Pricing.${t.key}.Alt`)), `${locale}: alternative`);
      }
      assert.doesNotMatch(body, /\{chat\./);
      assert.ok(body.includes(s("Pricing.Ark.After").trim()));
    }
  });

  it("public/llms.txt published prices are generated from the registry", () => {
    const { render } = require("./generate-llms-txt.js");
    const current = fs.readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
    assert.equal(render(current), current, "run node scripts/generate-llms-txt.js");
    for (const t of facts.CHAT_WEBSITE.tiers) assert.ok(current.includes(facts.formatChf(t.setupChf)));
  });
});

describe("owner-confirmed terms and hosting (5 languages)", () => {
  for (const locale of LOCALES) {
    it(`${locale}: the home FAQ publishes the implementation, pilot and notice periods`, () => {
      const faq = readJson(`src/translations/${locale}/faq.json`);
      assert.equal(faq.Answer5.match(/2-4/g)?.length, 2);
      assert.match(faq.Answer7, /4-8/);
      assert.match(faq.Answer8, /30-60/);
      const months = facts.CHAT_WEBSITE.tiers[0].alternative.commitmentMonths;
      assert.ok(facts.fillCommercial(faq.Answer8).includes(String(months)), "fixed website term");
      assert.match(readJson(`src/translations/${locale}/ai-consulting.json`).Presentation.Approach.Steps[3].Text, /4-8/);
    });

    it(`${locale}: Swiss GPT limits Azure hosting claims to the managed service`, () => {
      const managed = {
        en: /managed/i, fr: /géré|gérons/i, de: /verwaltet/i, es: /gestionado|gestionada/i, pt: /gerido|gerida/i,
      }[locale];
      const gpt = readJson(`src/translations/${locale}/swiss-gpt.json`);
      const hero = gpt.Hero.Description;
      assert.ok(gpt.Deployment.Search && gpt.Faq.Items[6].Answer.includes(gpt.Deployment.Search));
      const meta = readJson(`src/translations/${locale}/metadata.json`).pages["/products/swiss-gpt"].description;
      for (const text of [hero, meta]) {
        assert.match(text, /Microsoft Azure/);
        assert.match(text, managed);
      }
      const solutions = readJson(`src/translations/${locale}/solutions.json`);
      for (const solution of Object.values(solutions).filter((s) => s.product === "swiss-gpt")) {
        const descriptions = [solution.answer, ...solution.features.map((f) => f.description),
          ...solution.how.map((step) => step.description), ...solution.faq.map((q) => q.a)];
        for (const text of descriptions.filter((s) => /Azure/.test(s))) assert.match(text, managed, text);
      }
    });

    it(`${locale}: agents and solutions specify Swiss Azure hosting`, () => {
      const agents = readJson(`src/translations/${locale}/ai-agents.json`);
      const swiss = /Suisse|Swiss|Switzerland|Schweiz|Suiza|Suíça/i;
      for (const text of [agents.Features.Integration.Description, agents.Faq.Items[0].Answer]) {
        assert.match(text, /Azure AI Foundry/);
        assert.match(text, swiss);
      }
      for (const [slug, s] of Object.entries(readJson(`src/translations/${locale}/solutions.json`))) {
        if (!s?.features) continue;
        assert.match(s.features[3].description, /Azure/, slug);
        assert.match(s.features[3].description, swiss, slug);
        const faq = s.faq[slug === "swiss-gpt-secure-chat" ? 0 : 2];
        assert.match(faq.a, /Azure/, slug);
        assert.match(faq.a, swiss, slug);
        if (slug === "swiss-gpt-secure-chat") assert.match(s.how[2].description, /Azure/);
      }
    });
  }
});

/** The separate ChatGPT or Claude subscription sits next to every chat-website price. */
describe("chat-website price conditions", () => {
  it("withChatConditions appends the subscription while it is not included", () => {
    assert.equal(facts.CHAT_WEBSITE.aiSubscriptionIncluded, false);
    assert.equal(facts.withChatConditions("Price.", "Subscription."), "Price. Subscription.");
  });
  it("the hero offer note and the pricing heading carry it, no detached paragraph", () => {
    const src = fs.readFileSync(path.join(ROOT, "app/[locale]/products/chat-website/page.tsx"), "utf8");
    assert.match(src, /<OfferNote basis=\{withChatConditions\(c\("Offer\.ChatPrice"\), s\("Pricing\.Subscription"\)\)\}/);
    assert.match(src, /description=\{withChatConditions\(s\("Pricing\.Description"\), s\("Pricing\.Subscription"\)\)\}/);
    assert.match(src, /conditions: withChatConditions\("", s\("Pricing\.Subscription"\)\)/, "JSON-LD offers carry it too");
    assert.equal(src.match(/Pricing\.Subscription/g).length, 3, "Pricing.Subscription only through withChatConditions");
  });
  it("llms-full.txt: the subscription follows the plan description, before the tiers", async () => {
    const { publicPages } = load(path.join(ROOT, "src/lib/public-pages.ts"));
    for (const locale of LOCALES) {
      const body = (await publicPages(locale)).find((p) => p.path === facts.CHAT_WEBSITE.path).body();
      const s = sFor(locale);
      const at = body.indexOf(s("Pricing.Subscription"));
      const firstTier = body.indexOf(`- **${s("Pricing.Essential.Name")}`);
      assert.ok(at >= 0 && at < firstTier, `${locale}: subscription before the tier list`);
    }
  });
});
