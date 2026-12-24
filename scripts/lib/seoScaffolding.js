"use strict";
/**
 * Detects SEO scaffolding that a generation prompt can leak into a
 * published article: "search intent" lines, keyword lists ("Mots-clés :
 * a, b, c", "## Keywords to watch"), related-query lists, suggested slugs.
 * Used by the weekly and refresh validators (blocking) and by a test over
 * every published article, in the five languages.
 */

const KEYWORDS =
  "mots?[- ]cl[ée]s?|keywords?|key words|schl[üu]sselw[öo]rter|suchbegriffe|palabras?[- ]clave|palavras?[- ]chave|seo[- ]keywords?";
const INTENT =
  "intention de recherche|search intent|user intent|suchintention|suchabsicht|intenci[oó]n de b[uú]squeda|inten[cç][aã]o de (?:pesquisa|busca)|requ[êe]tes associ[ée]es|related (?:queries|searches)|verwandte suchanfragen|b[uú]squedas relacionadas|pesquisas relacionadas|slug sugg[ée]r[ée]|suggested slug|mot[- ]cl[ée] principal|primary keyword|haupt-?keyword|palabra clave principal|palavra-chave principal|primarykeyword|secondarykeywords";

// Start of a line: optional Markdown marker, optional bold, then at most
// 40 characters without a colon before the label.
const LEAD = String.raw`^\s*(?:#{1,6}\s+|[-*+>]\s+|\d+[.)]\s+)?(?:\*\*|__)?[^:\n|]{0,40}?`;
const INTENT_LINE = new RegExp(`${LEAD}\\b(?:${INTENT})[^:\\n]{0,40}:`, "i");
const KEYWORD_LABEL = new RegExp(`${LEAD}\\b(?:${KEYWORDS})\\b[^:\\n]{0,40}:(.*)$`, "i");
const HEADING = new RegExp(`^\\s*#{1,6}\\s+.*\\b(?:${KEYWORDS}|${INTENT})\\b`, "i");
// A label left alone on its line ("**Palabras clave", "Keywords:").
const BARE_LABEL = new RegExp(`^\\s*(?:[-*+>]\\s+)?(?:\\*\\*|__)?\\s*(?:${KEYWORDS}|${INTENT})\\s*(?:\\*\\*|__)?\\s*:?\\s*(?:\\*\\*|__)?\\s*$`, "i");
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+/;

function listItems(text) {
  return text
    .replace(/[*_`]/g, "")
    .split(/[,;·|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Problems found in one Markdown/plain string (one entry per offending line). */
function findScaffolding(text) {
  if (typeof text !== "string" || !text) return [];
  const problems = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    let hit = false;
    if (HEADING.test(line) || INTENT_LINE.test(line) || BARE_LABEL.test(line)) hit = true;
    else {
      const m = line.match(KEYWORD_LABEL);
      // "Keywords:" alone (list below) or followed by a list of 3+ terms.
      if (m && (listItems(m[1]).length === 0 || listItems(m[1]).length >= 3)) hit = true;
    }
    if (hit) problems.push(line.trim().slice(0, 120));
  }
  return problems;
}

function isScaffoldingLine(line) {
  return findScaffolding(line).length > 0;
}

/**
 * Removes scaffolding lines; after a heading or a bare label, the list that
 * follows it goes too. Used once to clean the existing corpus; generation
 * itself is blocked, never silently repaired.
 */
function stripScaffolding(text) {
  if (typeof text !== "string" || !findScaffolding(text).length) return text;
  const lines = text.split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (!isScaffoldingLine(lines[i])) {
      out.push(lines[i]);
      continue;
    }
    while (i + 1 < lines.length && (LIST_ITEM.test(lines[i + 1]) || (!lines[i + 1].trim() && i + 2 < lines.length && LIST_ITEM.test(lines[i + 2])))) i++;
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

/** Walks every string field of an article (title, description, content, faq...). */
function articleScaffolding(article) {
  const out = [];
  const walk = (value, field) => {
    if (typeof value === "string") {
      for (const p of findScaffolding(value)) out.push(`${field}: ${p}`);
    } else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${field}[${i}]`));
    else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) walk(v, field ? `${field}.${k}` : k);
    }
  };
  walk(article, "");
  return out;
}

module.exports = { findScaffolding, articleScaffolding, stripScaffolding };
