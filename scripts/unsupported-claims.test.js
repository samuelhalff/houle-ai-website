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
  // Agents (HOSTING.agentsDescription): a person approves every action with real effect, said the same way everywhere.
  [/étapes? sensibles?|sensitive steps?|sensiblen Schritt|pasos? sensibles?|etapas? sensíve(l|is)|L'agent agit, l'humain|The agent acts, the human|El agente actúa, el humano|O agente age, o humano|puis exécute les actions via vos outils|then executes actions through your connected tools/i, "agents approval rule stated inconsistently"],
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
/**
 * Pass 3 (25.12.2026, default while the owner is away): the old « client
 * story » articles are illustrative scenarios, clearly labelled, without
 * first-person delivery claims or outcome figures; no article promises
 * Swiss-only processing or quotes unsourced client feedback or studies.
 */
const SCENARIO_SLUGS = [
  "automatisation-courrier-entrant-ia",
  "allocation-taches-dynamique-teams-planner",
  "detection-delais-SPFx-calendriers",
  "validation-notes-frais-power-automate-approvals",
  "relance-factures-impayees-power-automate",
  "onboarding-clients-automatise-sharepoint-forms",
  "resume-documents-juridiques-azure-ai",
  "tableau-bord-projets-power-bi-project",
  "assistant-redaction-contrats-ia",
  "gestion-contrats-SPFx-alertes-metadata",
  "base-connaissances-recherche-semantique-ai",
  "transcription-reunions-extraction-actions",
  "workflows-approbation-multi-niveaux-adaptive-cards",
];
const SCENARIO_LABEL = {
  fr: "*Scénario illustratif. Cette situation est un exemple construit pour montrer la démarche. Elle ne décrit pas un mandat réel de houle, et les chiffres de départ sont des hypothèses, pas des résultats mesurés.*",
  en: "*Illustrative scenario. This situation is a constructed example to show the approach. It does not describe a real houle engagement, and the starting figures are assumptions, not measured results.*",
  de: "*Illustratives Szenario. Diese Situation ist ein konstruiertes Beispiel, das die Vorgehensweise zeigt. Sie beschreibt kein reales Mandat von houle, und die Ausgangszahlen sind Annahmen, keine gemessenen Ergebnisse.*",
  es: "*Escenario ilustrativo. Esta situación es un ejemplo construido para mostrar el enfoque. No describe un encargo real de houle y las cifras de partida son hipótesis, no resultados medidos.*",
  pt: "*Cenário ilustrativo. Esta situação é um exemplo construído para mostrar a abordagem. Não descreve um projeto real da houle e os números de partida são hipóteses, não resultados medidos.*",
};
const SCENARIO_WORD = { fr: /[Ss]cénario/, en: /[Ss]cenario/, de: /[Ss]zenario/, es: /[Ee]scenario/, pt: /[Cc]enário/ };
const FIRST_PERSON = {
  fr: /\b[Nn]ous avons\b|\b[Nn]otre (équipe|solution|client)|\b[Nn]os clients\b/,
  en: /\b[Ww]e (have )?(built|developed|created|designed|deployed|implemented|delivered|helped|set up)\b|\b[Oo]ur (team|client|clients|solution)\b/,
  de: /\b[Ww]ir haben\b|\b[Uu]nser(e|en)? (Team|Kunde|Kunden|Lösung)\b|\bentwickelten wir\b/,
  es: /\b(hemos|desarrollamos|creamos|diseñamos|implementamos|construimos|ayudamos)\b|\bnuestr[oa]s? (equipo|cliente|clientes|solución)\b/i,
  pt: /\b(desenvolvemos|criámos|criamos|concebemos|implementámos|implementamos|construímos|ajudámos|ajudamos)\b|\bnoss[oa]s? (equipa|equipe|cliente|clientes|solução)\b/i,
};
const OUTCOME = /\d[\s  ]?%|\b(dix|trois|deux|ten|three|zehn|drei|diez|tres|dez|três)\s+(fois|times|mal|veces|vezes)\b|\b\d+\s*(fois|times|mal|veces|vezes|x)\b|divis(é|ée)s? par|tripl|vervielfach|verdreifach|halbiert/i;
const ARTICLE_CLAIMS = [
  [/périmètre suisse|Swiss perimeter|within Switzerland|schweizerischen (Umfeld|Perimeter)|perímetro suizo|perímetro suíço/i, "Swiss-only processing promised in an article"],
  // No \b after the stem: « triplé » ends on a letter JS does not count as a word character.
  [/\btripl(?:e|é|ée|és|ées|er|ed|es|ing|ant)(?![A-Za-zÀ-ÿ])|verdreifach|triplic/i, "unsourced « tripled » outcome"],
  [/retours des clients|client feedback|Kundenfeedback|Rückmeldungen (von|der) Kunden|comentarios de (los )?clientes|feedback dos clientes/i, "unsourced client feedback"],
  [/étude récente menée auprès|recent study (of|among|conducted)|kürzlich durchgeführte Studie|estudio reciente realizado|estudo recente realizado/i, "unsourced study"],
];

describe("articles: scenarios and unsupported claims (pass 3)", () => {
  for (const locale of LOCALES) {
    it(`${locale}: former client stories are labelled scenarios without outcome figures or first-person delivery`, () => {
      const articles = readJson(`src/translations/${locale}/ressources.json`).Articles;
      for (const slug of SCENARIO_SLUGS) {
        const a = articles.find((x) => x.slug === slug);
        assert.ok(a, `${locale}: ${slug} missing`);
        assert.equal(a.content.split(SCENARIO_LABEL[locale]).length - 1, 1, `${locale} ${slug}: scenario label once`);
        assert.match(a.description, SCENARIO_WORD[locale], `${locale} ${slug}: description says « scenario »`);
        if (a.metaDescription) assert.match(a.metaDescription, SCENARIO_WORD[locale], `${locale} ${slug}: metaDescription`);
        const fields = { title: a.title, metaTitle: a.metaTitle || "", description: a.description, metaDescription: a.metaDescription || "", content: a.content, faq: JSON.stringify(a.faq || []) };
        for (const [field, text] of Object.entries(fields)) {
          assert.doesNotMatch(text, FIRST_PERSON[locale], `${locale} ${slug}.${field}: first-person delivery claim`);
          assert.doesNotMatch(text, OUTCOME, `${locale} ${slug}.${field}: outcome figure`);
        }
      }
    });
    it(`${locale}: no article promises Swiss-only processing or quotes unsourced feedback or studies`, () => {
      for (const a of readJson(`src/translations/${locale}/ressources.json`).Articles) {
        const text = [a.title, a.description, a.metaDescription || "", a.content, JSON.stringify(a.faq || [])].join("\n");
        for (const [re, why] of ARTICLE_CLAIMS) assert.doesNotMatch(text, re, `${locale} ${a.slug}: ${why}`);
      }
    });
  }
});

// Follow-up of pass 3 (25.12.2026): generic case studies stay, labelled as
// illustrative examples in every language, without unsourced outcome figures.
describe("articles: case studies are labelled examples without unsourced figures", () => {
  const { caseStudyProblems, LABEL } = require("./lib/case-study-claims");
  it("a results-achieved heading under the illustrative label fails, an indicators heading passes", () => {
    const body = (h) => `## Cas pratique : PME genevoise\n\n${LABEL.fr}\n\nUne PME trie ses courriels.\n\n### ${h}\n\n- Temps de tri : à mesurer`;
    for (const h of ["Résultats obtenus", "Résultats", "Résultats après 1 an"]) assert.equal(caseStudyProblems("fr", { content: body(h) }).length, 1, h);
    assert.deepEqual(caseStudyProblems("fr", { content: body("Indicateurs à mesurer") }), []);
    const en = `## Case Study: A Successful Implementation\n\n${LABEL.en}\n\nText.\n\n### Results Achieved\n\nTo be measured.`;
    assert.equal(caseStudyProblems("en", { content: en }).length, 2);
  });
  for (const locale of LOCALES) {
    it(`${locale}: every case-study section is labelled; no unsourced %, amount, duration or multiplier in case studies, examples or results`, () => {
      const problems = [];
      for (const a of readJson(`src/translations/${locale}/ressources.json`).Articles) {
        for (const p of caseStudyProblems(locale, a)) problems.push(`${a.slug}: ${p}`);
        assert.doesNotMatch(a.content, /Die Zahlen sind Annahmen zur Veranschaulichung/, `${a.slug}: old German-only note`);
      }
      assert.deepEqual(problems.slice(0, 15), [], `${problems.length} problem(s)`);
    });
    it(`${locale}: the example label is used at least once (same treatment in every language)`, () => {
      const n = readJson(`src/translations/${locale}/ressources.json`).Articles.filter((a) => a.content.includes(LABEL[locale])).length;
      assert.ok(n >= 20, `${locale}: ${n} labelled articles`);
    });
  }
});

describe("articles: Markdown tables are well formed", () => {
  // GFM drops or pads cells silently when the header, separator and rows
  // disagree; a mismatch is always an editing slip (pass 3 review, 25.12.2026).
  const cells = (line) => line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).length;
  const SEPARATOR = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
  function tableProblems(content) {
    const problems = [];
    const lines = content.split("\n");
    let fenced = false;
    for (let i = 0; i < lines.length; i++) {
      if (/^\s*(```|~~~)/.test(lines[i])) fenced = !fenced;
      if (fenced || !lines[i].includes("|") || !SEPARATOR.test(lines[i + 1] || "") || !lines[i + 1].includes("-")) continue;
      const width = cells(lines[i]);
      if (cells(lines[i + 1]) !== width) problems.push(`line ${i + 2}: separator has ${cells(lines[i + 1])} columns, header ${width}`);
      let j = i + 2;
      for (; j < lines.length && lines[j].trim().startsWith("|"); j++) {
        if (cells(lines[j]) !== width) problems.push(`line ${j + 1}: row has ${cells(lines[j])} columns, header ${width}: ${lines[j].slice(0, 80)}`);
      }
      i = j - 1;
    }
    return problems;
  }

  it("the check catches a short separator and a long row", () => {
    assert.equal(tableProblems("| a | b | c |\n|---|---|\n| 1 | 2 | 3 |").length, 1);
    assert.equal(tableProblems("| a | b |\n|---|---|\n| 1 | 2 | 3 |").length, 1);
    assert.equal(tableProblems("| a | b |\n|:--|--:|\n| 1 \\| x | 2 |").length, 0);
  });

  for (const locale of LOCALES) {
    it(`${locale}: every table has as many columns in its separator and rows as in its header`, () => {
      const bad = [];
      let tables = 0;
      for (const a of readJson(`src/translations/${locale}/ressources.json`).Articles) {
        tables += (String(a.content).match(/\n\s*\|?\s*:?-{3,}/g) || []).length;
        for (const p of tableProblems(String(a.content))) bad.push(`${a.slug} ${p}`);
      }
      assert.ok(tables > 50, `${locale}: only ${tables} tables found, the scan is broken`);
      assert.deepEqual(bad, []);
    });
  }
});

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
