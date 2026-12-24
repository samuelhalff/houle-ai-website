const test = require("node:test");
const assert = require("node:assert/strict");
const { findScaffolding, articleScaffolding, stripScaffolding } = require("./seoScaffolding");
const { validateArticleMetadata } = require("./articleRefresh");
const { scan } = require("../check-seo-scaffolding");

const LEAKS = [
  "Intention de recherche : informational (expliquer clairement)",
  "Search intent: commercial",
  "**Suchintention**: transaktional",
  "Intención de búsqueda: informacional",
  "Intenção de pesquisa: comercial",
  "Mot-clé principal : IA privée",
  "Mots-clés secondaires : a, b, c",
  "Keywords: Odoo 18, new in 2025, SME finance Geneva",
  "**Trending keywords**: LPP 2025, Geneva payroll, Swiss SME",
  "Trend-Keywords September 2025: Homeoffice, Payroll Genf, Compliance",
  "Relevante Suchbegriffe (natürlich eingebettet): Firma gründen, GmbH gründen, AG gründen",
  "## Mots clés à surveiller (Trends 2025)",
  "## Palavras-chave em destaque:",
  "**Palabras clave ",
  "Requêtes associées : x, y, z",
  "Related queries: x, y, z",
  "Slug suggéré: ia-privee",
];
const CLEAN = [
  "| Mot-clé | l'objet contient « urgent » | attribuer une catégorie |",
  "- **Analyse de texte** : Extraction de mots-clés ou résumé de documents.",
  "- **Teams**: cada proyecto tiene canal; un flujo detecta palabras clave (retraso, bloqueado, riesgo).",
  "L'IA ne se contente pas de trier sur la base de mots-clés, mais comprend le contexte.",
  "- **Recherche par mots-clés** : trouve un document par son titre.",
  "Résultat attendu : un texte engageant et optimisé pour le SEO.",
];

test("flags search intent and keyword-list blocks in five languages", () => {
  for (const line of LEAKS) assert.equal(findScaffolding(`Intro.\n\n${line}\n\nSuite.`).length, 1, line);
});

test("does not flag ordinary prose that mentions keywords", () => {
  for (const line of CLEAN) assert.deepEqual(findScaffolding(line), [], line);
});

test("generation and refresh validators reject scaffolding", () => {
  const article = { slug: "x", date: "2026-01-01", content: "Texte.\n\nKeywords: a, b, c", faq: [{ q: "Q ?", a: "R." }] };
  assert.match(validateArticleMetadata([article]).join(), /SEO scaffolding/);
  assert.equal(articleScaffolding({ faq: [{ q: "Search intent: x", a: "ok" }] }).length, 1);
});

test("stripping removes the heading and its list, nothing else", () => {
  const text = "Avant.\n\n## Keywords to watch\n- a, b\n- c\n\n### Suite\nTexte.";
  assert.equal(stripScaffolding(text), "Avant.\n\n### Suite\nTexte.");
  assert.equal(stripScaffolding("Aucun  problème.\n\n\n"), "Aucun  problème.\n\n\n");
});

test("no published article carries scaffolding (all locales)", () => {
  assert.deepEqual(scan(), []);
});
