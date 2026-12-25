/**
 * Case studies and examples in articles (default of 25.12.2026, pass 3):
 * every case-study section is labelled as an illustrative example, and no
 * section of that kind states an outcome figure (percentage, CHF amount,
 * hours or days, multiplier, ROI) unless the same paragraph links its source.
 *
 * Used by scripts/unsupported-claims.test.js; also a CLI for editors:
 *   node scripts/lib/case-study-claims.js <locale> [slug]
 */
const fs = require("node:fs");
const path = require("node:path");

const LABEL = {
  fr: "*Exemple illustratif : situation construite pour montrer la démarche, sans résultats mesurés.*",
  en: "*Illustrative example: a constructed situation to show the approach, with no measured results.*",
  de: "*Illustratives Beispiel: eine konstruierte Situation, die das Vorgehen zeigt, ohne gemessene Ergebnisse.*",
  es: "*Ejemplo ilustrativo: situación construida para mostrar el enfoque, sin resultados medidos.*",
  pt: "*Exemplo ilustrativo: situação construída para mostrar a abordagem, sem resultados medidos.*",
};

// Narrative case studies: must carry the label.
const CASE = {
  fr: /étude comparative|cas pratiques?|études? de cas|retours? d['’]expérience|cas concrets?|cas clients?|exemples? (concrets?|fictifs?|pratiques?|réels?)|réussite|success|^(\d+\.\s*)*étude\s*\d+\s*:/i,
  en: /comparative study|case stud(y|ies)|practical case|real cases?|concrete (cases?|examples?)|client cases?|customer stor|success stor|fictional example|practical example|achieved benefits|^(\d+\.\s*)*(use case|study)\s*\d*\s*:/i,
  de: /vergleichsstudie|praxisbeispiel|praxisfäll|fallbeispiel|fallstudie|konkretes beispiel|fiktives beispiel|anwendungsbeispiel|erfolgsgeschichte|erzielte erfolge|^(\d+\.\s*)*(studie|anwendungsfall)\s*\d*\s*:/i,
  es: /estudio comparativo|casos? prácticos?|estudios? de caso|casos? de estudio|casos? de éxito|casos? reales|casos? concretos?|ejemplos? (concretos?|ficticios?|prácticos?|reales)|casos? de clientes?|^(\d+\.\s*)*(estudio|caso de uso)\s*\d*\s*:/i,
  pt: /estudo comparativo|casos? práticos?|estudos? de caso|casos? de estudo|casos? de sucesso|casos? reais|casos? concretos?|exemplos? (concretos?|fictícios?|práticos?|reais)|casos? de clientes?|^(\d+\.\s*)*(estudo|caso de uso)\s*\d*\s*:/i,
};
// Other sections where invented outcomes tend to sit: results, examples,
// worked calculations (generic KPI targets are advice, not outcomes).
const OTHER = {
  fr: /^(tableau\s*:\s*)?exemples?\b|^(\d+\.\s*)*(résultats?|exemples?\b)|exemple (chiffré|de calcul)|calcul du roi|résultats? (obtenus?|attendus?)/i,
  en: /^(table\s*:\s*)?(example|sample)s?\b|^(\d+\.\s*)*(results?|examples?\b|expected results|outcomes?\b)|worked example|example (roi )?calculation|roi calculation/i,
  de: /^(tabelle\s*:\s*)?beispiele?\b|^(\d+\.\s*)*(ergebnisse?|beispiele?\b|erwartete ergebnisse)|rechenbeispiel|beispielhafte|roi-berechnung/i,
  es: /^(tabla\s*:\s*)?ejemplos?\b|^(\d+\.\s*)*(resultados?|ejemplos?\b)|ejemplo (numérico|de cálculo)|cálculo del roi/i,
  pt: /^(tabela\s*:\s*)?exemplos?\b|^(\d+\.\s*)*(resultados?|exemplos?\b)|exemplo (numérico|de cálculo)|cálculo do roi/i,
};

// Headings that present results as achieved; not allowed in a section
// labelled as an illustrative example (pass 3 review, 25.12.2026).
const RESULT_CLAIM = {
  fr: /^(\d+\.\s*)*([a-z]?\d*\s*:\s*)?(tableau\s*:\s*)?résultats?\b(?!\s+(à mesurer|attendus?))|résultats? obtenus/i,
  en: /^(\d+\.\s*)*(table\s*:\s*)?results?\b(?!\s+(to measure|expected))|results? achieved|achieved (results|benefits)/i,
  de: /^(\d+\.\s*)*(tabelle\s*:\s*)?ergebnisse?\b|erzielte/i,
  es: /^(\d+\.\s*)*(tabla\s*:\s*)?resultados?\b(?!\s+(a medir|esperados?))|(resultados|beneficios) obtenidos/i,
  pt: /^(\d+\.\s*)*(tabela\s*:\s*)?resultados?\b(?!\s+(a medir|esperados?))|(resultados|benefícios) obtidos/i,
};
// A case-study heading must not announce a success it cannot show.
const SUCCESS = {
  fr: /réussites?\b|réussie?s?\b|succès/i,
  en: /\bsuccess(ful)?\b/i,
  de: /\berfolg(e|reich\w*)?\b/i,
  es: /\béxitos?\b|exitos[ao]s?/i,
  pt: /\bsucesso\b|bem-sucedid/i,
};

const N = String.raw`\d[\d'’.,   ]*`;
const UNIT_TIME = String.raw`(heures?|jours?|semaines?|mois|ans|hours?|days?|weeks?|months?|years?|Stunden|Tage[n]?|Wochen|Monate[n]?|Jahre[n]?|horas?|días|dias|semanas|meses|anos|años|h\b|min\b|minutes?|Minuten|minutos)`;
const FIGURE = new RegExp(
  [
    String.raw`\d[\d.,]*\s?%`,
    String.raw`\b(pour ?cent|percent|Prozent|por ?ciento|por ?cento)\b`,
    String.raw`(CHF|EUR|USD|€|\$|Fr\.)\s?\d`,
    String.raw`\d[\d'’.,   ]*\s?(CHF|EUR|€|francs|Franken|francos)`,
    `${N}\\s?${UNIT_TIME}`,
    String.raw`\b\d+(?:[.,]\d+)?\s?[x×](?![A-Za-z0-9])`,
    String.raw`\b(deux|trois|quatre|cinq|dix|two|three|four|five|ten|zwei|drei|vier|fünf|zehn|dos|tres|cuatro|cinco|diez|duas|dois|três|quatro|dez)\s+(fois|times|mal|veces|vezes)\b`,
    String.raw`\bROI\b[^.\n]{0,40}\d`,
  ].join("|"),
  "i",
);
const SOURCED = /\]\(https?:\/\//;
// A schedule or a rule is not an outcome: "every 6 months", "received after 6 pm".
const SCHEDULE = /(tous les|toutes les|chaque|every|alle|jede[nr]?|cada|a cada|après|after|nach|después de|después|após|avant|before|vor|antes de|à|at|um|a las|às|las|para)\s*$/i;
const GLOBAL_FIGURE = new RegExp(FIGURE.source, "gi");
function firstOutcomeFigure(line) {
  for (const m of line.matchAll(GLOBAL_FIGURE)) {
    const before = line.slice(Math.max(0, m.index - 16), m.index);
    if (new RegExp(UNIT_TIME, "i").test(m[0]) && !/%|CHF|€/.test(m[0]) && SCHEDULE.test(before)) continue;
    return m[0];
  }
  return null;
}

function sections(content) {
  const lines = content.split("\n");
  const heads = [];
  lines.forEach((l, i) => {
    const m = l.match(/^(#{2,6})\s+(.+?)\s*$/);
    if (m) heads.push({ i, level: m[1].length, title: m[2] });
  });
  return heads.map((h, k) => {
    let end = lines.length;
    for (const n of heads.slice(k + 1)) if (n.level <= h.level) { end = n.i; break; }
    return { ...h, end, body: lines.slice(h.i + 1, end).join("\n") };
  });
}

function caseStudyProblems(locale, article) {
  const problems = [];
  const all = sections(article.content || "");
  const labelled = (s, enclosing) => [s, ...enclosing].some((e) => e.body.includes(LABEL[locale]));
  all.forEach((s, k) => {
    const isCase = CASE[locale].test(s.title);
    // The label may sit in the section or in a section that encloses it.
    const enclosing = all.slice(0, k).filter((e) => e.level < s.level && e.end >= s.end);
    if (!isCase && !OTHER[locale].test(s.title)) {
      if (labelled(s, enclosing) && RESULT_CLAIM[locale].test(s.title)) problems.push(`« ${s.title} »: heading presents results as achieved in an illustrative example`);
      return;
    }
    if (isCase && ![s, ...enclosing].some((e) => e.body.includes(LABEL[locale]))) problems.push(`« ${s.title} »: label missing`);
    if (labelled(s, enclosing) && (RESULT_CLAIM[locale].test(s.title) || (isCase && SUCCESS[locale].test(s.title)))) problems.push(`« ${s.title} »: heading presents results as achieved in an illustrative example`);
    for (const para of s.body.split(/\n\s*\n/)) {
      if (SOURCED.test(para)) continue;
      for (const line of para.split("\n")) {
        const m = firstOutcomeFigure(line);
        if (m) problems.push(`« ${s.title} »: unsourced figure « ${m.trim()} » in: ${line.trim().slice(0, 120)}`);
      }
    }
  });
  return problems;
}

module.exports = { LABEL, CASE, OTHER, FIGURE, RESULT_CLAIM, SUCCESS, sections, caseStudyProblems };

if (require.main === module) {
  // --file <locale> <content.md>: check one edited article body.
  if (process.argv[2] === "--file") {
    const [, locale, file] = process.argv.slice(2);
    const p = caseStudyProblems(locale, { content: fs.readFileSync(file, "utf8") });
    for (const x of p) console.log("  - " + x);
    console.log(`${p.length} problem(s)`);
    process.exit(p.length ? 1 : 0);
  }
  const [locale, slug] = process.argv.slice(2);
  const file = path.join(__dirname, "../../src/translations", locale, "ressources.json");
  const articles = JSON.parse(fs.readFileSync(file, "utf8")).Articles;
  let total = 0;
  for (const a of articles) {
    if (slug && a.slug !== slug) continue;
    const p = caseStudyProblems(locale, a);
    if (p.length) { total += p.length; console.log(`\n${a.slug} (${p.length})`); for (const x of p) console.log("  - " + x); }
  }
  console.log(`\n${total} problem(s)`);
}
