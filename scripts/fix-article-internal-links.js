const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "src", "translations");

function parseArgs(argv) {
  return {
    apply: argv.includes("--apply"),
    check: argv.includes("--check") || argv.includes("--ci"),
    // Restrict the fix to one article so unrelated articles never change.
    slug: (argv.find((a) => a.startsWith("--slug=")) || "").slice("--slug=".length) || null,
  };
}

function listLocales() {
  return fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((name) => !name.startsWith("."));
}

function loadJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, json) {
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + "\n", "utf8");
}

function fixMalformedInternalMarkdownLinks(text) {
  if (typeof text !== "string" || text.length === 0) return text;

  let out = text;
  let safety = 0;
  const before = out;

  // Fix patterns like:
  // - [Team](/[team](/team)) -> [Team](/team)
  // - [Tax Services](/services/[taxes](/services/taxes)) -> [Tax Services](/services/taxes)
  // We run these in a loop because multiple malformed links can be nested.
  while (safety++ < 10) {
    const prev = out;

    // Case A: link target is "/[...](...)", keep the inner path.
    out = out.replace(
      /\]\(\/(?:[^\s\]\/]+)?\[[^\]]+\]\((\/[^\s)]+)\)\)/g,
      "]($1)",
    );

    // Case B: link target is "/[...](...))" (extra closing paren), keep the inner path.
    out = out.replace(
      /\]\(\/(?:[^\s\]\/]+)?\[[^\]]+\]\((\/[^\s)]+)\)\)\)/g,
      "]($1)",
    );

    // Case C: link target is "(/[x](...))" without the leading slash before bracket.
    out = out.replace(/\]\(\[([^\]]+)\]\((\/[^\s)]+)\)\)/g, "]($2)");

    if (out === prev) break;
  }

  // Fix common bracketed path fragments that might appear without a full markdown link.
  // Example: /services/[taxes](/services/taxes) -> /services/taxes
  out = out.replace(/\/services\/\[[^\]]+\]\((\/services\/[^\s)]+)\)/g, "$1");
  out = out.replace(/\/\[[^\]]+\]\((\/[^\s)]+)\)/g, "$1");

  return out === before ? text : out;
}

// Pages that never existed on houle.ai: the link is removed, its text kept.
const NO_PAGE = /^(?:\/(?:fr|en|de|es|pt))?\/(?:team|about|partners)\/?(?:#.*)?$/;
// houle.ai sections that need the locale prefix the router expects.
const NEEDS_PREFIX = /^\/(?:contact|solutions|ressources|products|services\/(?:ai-consulting|microsoft-consulting)|legal\/(?:privacy|terms|cookies))(?=\/|[?#]|$)/;

/**
 * Internal links in the locale's own form: prefixed, trailing slash (the
 * router answers other forms with a redirect), no link to pages that do not
 * exist, and no "Ark Fiduciaire" label pointing at houle.ai itself.
 */
function fixLocaleLinks(text, locale) {
  if (typeof text !== "string" || !text) return text;
  return text.replace(/\[([^\]\n]*)\]\(([^)\s]+)\)/g, (whole, label, target) => {
    const host = /^https?:\/\/(?:www\.)?houle\.ai/.exec(target);
    if (!host && !target.startsWith("/")) return whole;
    let p = host ? target.slice(host[0].length) || "/" : target;
    if (/^ark fiduciaire$/i.test(label.trim()) && /^\/(?:fr|en|de|es|pt)\/?$/.test(p)) return label;
    if (NO_PAGE.test(p)) return label;
    if (NEEDS_PREFIX.test(p)) p = `/${locale}${p}`;
    // The bare root redirects to /fr/: point to the home page of the article's language.
    if (p === "/" || /^\/[#?]/.test(p)) p = `/${locale}/${p.slice(1)}`;
    if (!/^\/(?:fr|en|de|es|pt)(?:\/|$)/.test(p)) return whole;
    // Only the pathname is normalised; the query string (e.g. ?sujet=, the
    // contact intent) and the fragment are kept as written.
    const [, pathPart, query = "", hash = ""] = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(p);
    const last = pathPart.split("/").pop() || "";
    const fixedPath = pathPart.endsWith("/") || last.includes(".") ? pathPart : `${pathPart}/`;
    const next = (host ? host[0] : "") + fixedPath + query + hash;
    return next === target ? whole : `[${label}](${next})`;
  });
}

function fixRessourcesJson(json, slug = null, locale = "fr") {
  if (!json || !Array.isArray(json.Articles)) return { json, changes: 0 };
  let changes = 0;

  for (const article of json.Articles) {
    if (slug && article.slug !== slug) continue;
    for (const key of ["title", "description", "content"]) {
      if (typeof article[key] !== "string") continue;
      const fixed = fixLocaleLinks(fixMalformedInternalMarkdownLinks(article[key]), locale);
      if (fixed !== article[key]) {
        article[key] = fixed;
        changes++;
      }
    }
    for (const item of Array.isArray(article.faq) ? article.faq : []) {
      const fixed = fixLocaleLinks(item.a, locale);
      if (fixed !== item.a) {
        item.a = fixed;
        changes++;
      }
    }
  }

  return { json, changes };
}

function main() {
  const { apply, check, slug } = parseArgs(process.argv.slice(2));
  if (apply && check) {
    console.error("Use either --apply or --check, not both.");
    process.exit(2);
  }

  const locales = listLocales();
  let totalChanges = 0;
  const changedFiles = [];

  for (const locale of locales) {
    const filePath = path.join(ROOT, locale, "ressources.json");
    if (!fs.existsSync(filePath)) continue;
    const json = loadJson(filePath);
    const { json: fixedJson, changes } = fixRessourcesJson(json, slug, locale);
    if (changes > 0) {
      totalChanges += changes;
      changedFiles.push(`src/translations/${locale}/ressources.json`);
      if (apply) writeJson(filePath, fixedJson);
    }
  }

  if (totalChanges === 0) {
    console.log("✅ No malformed internal markdown links found.");
    return;
  }

  if (apply) {
    console.log(
      `✅ Fixed ${totalChanges} malformed internal markdown link(s) in ${changedFiles.length} file(s).`,
    );
    return;
  }

  console.error(
    `❌ Found ${totalChanges} malformed internal markdown link(s) in ${changedFiles.length} file(s).`,
  );
  for (const f of changedFiles) console.error(` - ${f}`);
  if (check) process.exit(1);
}

if (require.main === module) main();

module.exports = { fixLocaleLinks, fixMalformedInternalMarkdownLinks };
