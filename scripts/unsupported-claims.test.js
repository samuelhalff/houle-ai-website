#!/usr/bin/env node
/**
 * Unsupported claims guard: the visible copy (5 languages), the code that
 * emits JSON-LD and metadata, public/llms.txt and /llms-full.txt must not
 * carry claims the repository cannot support: absolute hosting or
 * reliability promises, client attributions without evidence, unsourced
 * outcome percentages, generic contractual timelines.
 * Evidence registry: src/data/evidence.ts. Add a pattern for every
 * unsupported claim removed, never loosen one.
 */
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadTs } = require("./lib/loadTs");

const ROOT = path.resolve(__dirname, "..");
const LOCALES = ["fr", "en", "de", "es", "pt"];
const evidence = loadTs(path.join(ROOT, "src/data/evidence.ts"));

/** [pattern, reason]. Matched against every string of every source below. */
const FORBIDDEN = [
  [/hosted exclusively on (Microsoft )?Azure|hébergée? exclusivement sur (Microsoft )?Azure/i, "unconditional hosting promise"],
  [/complete data sovereignty|souveraineté complète|vollständige[nr]? Datensouveränität|soberanía completa|soberania completa/i, "absolute sovereignty promise"],
  [/in full compliance|en toute conformité|in voller Compliance|en total conformidad|em total conformidade/i, "compliance promise"],
  [/n'invente rien|n’invente rien|invents nothing|erfindet nichts|no inventa nada|não inventa nada/i, "absolute reliability promise"],
  [/école internationale|international school|internationale Schule|escuela internacional|escola internacional/i, "school client attribution without evidence"],
  [/grande institution médicale suisse|(major|large) Swiss medical institution|grossen Schweizer (Medizin|Gesundheits)institution|gran institución médica suiza|grande instituição médica suíça/i, "medical client attribution without evidence"],
  [/retours clients constatent|client feedback shows|Rückmeldungen von Kunden zeigen|comentarios de (los )?clientes (muestran|constatan)|feedback dos clientes (mostra|indica)/i, "unsourced client feedback figure"],
  [/52 (à|to|auf|a) 31|de 52 a 31/i, "unsourced payment-delay outcome"],
  [/30-60 (jours|days|Tage|Tagen|días|dias)|4-8 (semaines|weeks|Wochen|semanas)/i, "generic contractual timeline"],
  [/ROI (supérieur|above|über|superior)/i, "unsourced ROI"],
];
/** Articles rewritten as representative examples: no outcome percentage at all. */
const NO_PERCENT_SLUGS = [
  "gestion-securisee-mails-confidentiels-ai-outlook",
  "allocation-taches-dynamique-teams-planner",
  "relance-factures-impayees-power-automate",
];

const strings = (node, at = "", out = []) => {
  if (typeof node === "string") out.push([at, node]);
  else if (Array.isArray(node)) node.forEach((x, i) => strings(x, `${at}[${i}]`, out));
  else if (node && typeof node === "object") Object.entries(node).forEach(([k, v]) => strings(v, `${at}.${k}`, out));
  return out;
};
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx?)$/.test(e.name) && !/\.test\./.test(e.name)) out.push(p);
  }
  return out;
};
const check = (label, text) => {
  for (const [re, why] of FORBIDDEN) assert.doesNotMatch(text, re, `${label}: ${why}`);
};

describe("unsupported claims", () => {
  for (const locale of LOCALES) {
    it(`${locale}: translations`, () => {
      const dir = path.join(ROOT, "src/translations", locale);
      for (const f of fs.readdirSync(dir)) {
        for (const [at, text] of strings(readJson(`src/translations/${locale}/${f}`))) check(`${locale}/${f}${at}`, text);
      }
    });

    it(`${locale}: representative articles carry no outcome percentage`, () => {
      const articles = readJson(`src/translations/${locale}/ressources.json`).Articles;
      for (const slug of NO_PERCENT_SLUGS) {
        const a = articles.find((x) => x.slug === slug);
        assert.ok(a, `${locale}: ${slug} missing`);
        for (const [at, text] of strings({ d: a.description, c: a.content, f: a.faq })) {
          assert.doesNotMatch(text, /\d[\s  ]?%/, `${locale} ${slug}${at}: outcome percentage`);
        }
      }
    });

    it(`${locale}: AI consulting cases are classified, client projects need evidence`, () => {
      const cases = readJson(`src/translations/${locale}/ai-consulting.json`).Presentation.UseCases.Cases;
      const labels = evidence.CASE_LABELS;
      const verifiedSlugs = new Set(evidence.VERIFIED_PROJECTS.flatMap((p) => p.articleSlugs));
      for (const c of cases) {
        const kind = Object.keys(labels).find((k) => c.Summary.startsWith(labels[k][locale]));
        assert.ok(kind, `${locale}: unclassified case "${c.Title}"`);
        if (kind === "client") assert.ok(c.Slug && verifiedSlugs.has(c.Slug), `${locale}: "${c.Title}" is called a client project without evidence`);
      }
    });
  }

  it("code emitting JSON-LD, metadata and pages", () => {
    const files = [...walk(path.join(ROOT, "app")), ...walk(path.join(ROOT, "src/lib")), ...walk(path.join(ROOT, "src/data")), ...walk(path.join(ROOT, "src/components"))];
    for (const file of files) check(path.relative(ROOT, file), fs.readFileSync(file, "utf8"));
  });

  it("public/llms.txt", () => check("public/llms.txt", fs.readFileSync(path.join(ROOT, "public/llms.txt"), "utf8")));

  it("/llms-full.txt", async () => {
    const { llmsFullTxt } = loadTs(path.join(ROOT, "src/lib/llms-full.ts"));
    check("llms-full.txt", await llmsFullTxt());
  });
});
