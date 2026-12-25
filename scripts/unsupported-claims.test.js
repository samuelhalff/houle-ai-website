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
  // Pass 2 (25.12.2026): absolute guarantees and unsourced generalisations.
  [/confidentialité absolue|absolute confidentiality|absoluter? Vertraulichkeit|confidencialidad absoluta|máxima confidencialidad|confidencialidad garantizada|confidencialidade absoluta|total confidencialidade/i, "absolute confidentiality promise"],
  [/La plupart des projets (d'|d’)?IA|Most AI projects|Die meisten KI-Projekte|La mayoría de los proyectos de IA|A maioria dos projetos de IA|projet (d'|d’)?IA se joue rarement|AI projects? rarely|KI-Projekte? (hängt|hängen|scheitert|scheitern) selten|proyectos? de IA rara vez|projetos? de IA raramente/i, "unsourced prevalence claim"],
  [/(cas( d'usage)?|use cases) les plus demandés|les cas les plus demandés|most (requested|in demand)|am häufigsten nachgefragt|gefragtesten|más solicitados|más demandados|mais procurados|mais solicitados/i, "unsourced demand ranking"],
];
/**
 * Commercial copy only (every namespace but the articles, the code, llms.txt
 * and llms-full.txt): hosting is chosen per project (HOSTING in
 * src/data/commercial-facts.ts), the first call is not advertised as free,
 * no total-control, zero-retention or compliance-by-hosting promise.
 * Articles may describe one real deployment (the Ark quote agent on Azure in
 * Switzerland), so they are not held to the per-project wording.
 */
const FORBIDDEN_COMMERCIAL = [
  [/\b[Ss]ur Azure en Suisse|\b[Oo]n Azure in Switzerland|[Ii]n der Schweiz auf Azure|[Aa]uf Azure in der Schweiz|\ben Azure en Suiza|\b[Nn]o Azure na Suíça/, "unconditional Azure Switzerland hosting"],
  [/périmètre suisse|within Switzerland|Swiss perimeter|schweizerischen (Umfeld|Perimeter)|perímetro suizo|perímetro suíço/i, "unconditional Swiss data residency"],
  [/Agents IA (spécialisés )?hébergés en Suisse|Plateforme (GPT|IA) hébergée en Suisse|Swiss-[Hh]osted (AI (agents|[Pp]latform)|GPT|specialised)|AI [Aa]gents [Hh]osted in Switzerland|In der Schweiz gehostete (KI-Agenten|KI-Plattform)|KI-Agenten, in der Schweiz gehostet|Agentes de IA (especializados )?(alojados|hospedados) (en Suiza|na Suíça)|Plataforma (GPT|de IA) (alojada|hospedada) (en Suiza|na Suíça)|serveurs GPT hébergés|GPT servers|GPT-Servern|servidores GPT/, "unconditional product hosting label"],
  [/contrôle total des données|complete data control|control total de datos|controle total de dados|zéro rétention|zero data retention|Null-Datenaufbewahrung|cero retención|retenção zero/i, "total control or zero retention promise"],
  [/assurent la conformité avec les exigences|gewährleisten die Einhaltung der Schweizer|garantizan el cumplimiento de los requisitos|garantem a conformidade com os requisitos|garantissant la conformité avec la LPD|ensuring compliance with Swiss nLPD|gewährleisten die (Einhaltung|Konformität)|garantizando (el cumplimiento|la conformidad) de la LPD|garantindo a conformidade com a LPD/i, "compliance by hosting"],
  [/appel gratuit|appel stratégique IA gratuit|appels? (stratégiques? )?(IA )?gratuits?|consultation IA gratuite|Free first call|free AI (consultation|strategy call)|Erstes Gespräch gratis|kostenlose(s|n)? (strategisches )?KI-(Gespräch|Beratung)|Primera llamada (gratis|gratuita)|llamada estratégica de IA gratuita|consulta ia gratuita|Primeiro contato grátis|conversa estratégica gratuita|consulta de ia gratuita/i, "free first call not stated on the visible pages"],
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
const check = (label, text, commercial = true) => {
  for (const [re, why] of FORBIDDEN) assert.doesNotMatch(text, re, `${label}: ${why}`);
  if (commercial) for (const [re, why] of FORBIDDEN_COMMERCIAL) assert.doesNotMatch(text, re, `${label}: ${why}`);
};

describe("unsupported claims", () => {
  for (const locale of LOCALES) {
    it(`${locale}: translations`, () => {
      const dir = path.join(ROOT, "src/translations", locale);
      for (const f of fs.readdirSync(dir)) {
        for (const [at, text] of strings(readJson(`src/translations/${locale}/${f}`))) check(`${locale}/${f}${at}`, text, f !== "ressources.json");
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
    // Article bodies are part of llms-full.txt: commercial wording is checked at its source (translations).
    check("llms-full.txt", await llmsFullTxt(), false);
  });
});

/**
 * Sources the articles point to must be there: a text that sends the reader
 * to the references, or that cites the European Commission, links the
 * official page (pass 2, 25.12.2026: the AI policy article named a Federal
 * Chancellery page its references did not carry).
 */
describe("article sources", () => {
  const COMMISSION = /(Selon la|According to the|Laut der|Según la|Segundo a) (Commission européenne|European Commission|Europäischen Kommission|Comisión Europea|Comissão Europeia)/;
  const CHANCELLERY = /Chancellerie fédérale|Federal Chancellery|Bundeskanzlei|Cancillería Federal|Chancelaria Federal/;
  for (const locale of LOCALES) {
    it(`${locale}: cited authorities are linked`, () => {
      for (const a of readJson(`src/translations/${locale}/ressources.json`).Articles) {
        const urls = [...(a.references || []).map((r) => r.url), ...String(a.content).matchAll(/\]\((https?:[^)\s]+)\)/g)].map((u) => (Array.isArray(u) ? u[1] : u));
        if (COMMISSION.test(a.content)) {
          assert.ok(urls.some((u) => /^https:\/\/([a-z-]+\.)*ec\.europa\.eu\//.test(u) || /^https:\/\/eur-lex\.europa\.eu\//.test(u)), `${locale} ${a.slug}: cites the European Commission without linking it`);
        }
        if (CHANCELLERY.test(a.content)) {
          assert.ok(urls.some((u) => /^https:\/\/www\.(bk|fedlex)\.admin\.ch\//.test(u)), `${locale} ${a.slug}: points to a Federal Chancellery page that is not linked`);
        }
      }
    });

    it(`${locale}: the AI policy article links the Federal Council release, the FDPIC and the Commission`, () => {
      const a = readJson(`src/translations/${locale}/ressources.json`).Articles.find((x) => x.slug === "politique-usage-ia-clauses-gouvernance");
      const urls = a.references.map((r) => r.url);
      assert.ok(urls.some((u) => /^https:\/\/www\.admin\.ch\/gov\/[a-z]{2}\/.*msg-id-104110\.html$/.test(u)), "Federal Council release of 12.02.2025");
      assert.ok(urls.some((u) => /^https:\/\/www\.edoeb\.admin\.ch\//.test(u)), "FDPIC page");
      assert.ok(urls.some((u) => u.startsWith("https://digital-strategy.ec.europa.eu/")), "European Commission AI Act page");
      assert.match(a.content, /\]\(https:\/\/digital-strategy\.ec\.europa\.eu\/[a-z]{2}\/policies\/regulatory-framework-ai\)/, "Commission linked where it is cited");
    });
  }
});
