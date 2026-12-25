import { NextResponse } from "next/server";
import { locales, type Locale } from "@/src/lib/i18n-locales";
import { localizePath } from "@/src/lib/paths";
import { hreflangFor } from "@/src/lib/hreflang";
import { getArticles, getValidLocalesForSlug } from "@/src/lib/articles";
import { getTranslationsRecord } from "@/src/lib/i18n";
import { lastmodFor, listingDateOf, type PathEntry } from "@/src/lib/sitemap-dates";

const BASE = "https://houle.ai";
const canonicalLocale: Locale = "fr";
// Page dates come from the content records in src/data/content-revisions.json
// (dated when their text changes, checked by scripts/content-revisions.test.js),
// never from the build date: a build date would mark every URL as modified on
// each deploy, and IndexNow pings the URLs whose lastmod changed. Articles use
// `updated` or `date`.
function getPlaceholderLocales(): Set<string> {
  const raw = process.env.PLACEHOLDER_LOCALES || "";
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

function getSitemapLocales() {
  const placeholderLocales = getPlaceholderLocales();
  return locales.filter((locale) => !placeholderLocales.has(locale));
}

const staticPaths = [
  "/",
  "/services",
  "/products",
  "/ressources",
  "/contact",
  "/solutions",
  "/legal/terms",
  "/legal/privacy",
  "/legal/cookies",
];

const servicePaths = [
  "/services/ai-consulting",
  "/services/microsoft-consulting",
];

const productPaths = [
  "/products/ai-agents",
  "/products/word-addin",
  "/products/outlook-addin",
  "/products/swiss-gpt",
  "/products/chat-website",
];

// Enumerate all solution slugs from the FR solutions.json (canonical), like articles.
function buildSolutionEntries(): PathEntry[] {
  const solutions = getTranslationsRecord("fr", "solutions") as Record<
    string,
    { hero?: unknown }
  >;
  return Object.keys(solutions)
    .filter((slug) => {
      const entry = solutions[slug];
      return entry && typeof entry === "object" && (entry as { hero?: unknown }).hero;
    })
    .map((slug) => ({ path: `/solutions/${slug}` }));
}


function escapeXml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function buildArticleEntries(sitemapLocales: Locale[]): Promise<PathEntry[]> {
  const canonicalArticles = await getArticles(canonicalLocale);
  const byLang = new Map<Locale, Awaited<ReturnType<typeof getArticles>>>();
  for (const locale of sitemapLocales) byLang.set(locale, await getArticles(locale));
  const entries: PathEntry[] = [];

  for (const article of canonicalArticles) {
    const validLocales = (await getValidLocalesForSlug(article.slug)).filter((locale) =>
      sitemapLocales.includes(locale),
    );
    const byLocale: PathEntry["byLocale"] = {};
    for (const locale of validLocales) {
      const translated = (byLang.get(locale) || []).find((a) => a.slug === article.slug);
      if (translated) byLocale[locale] = { date: translated.date, updated: translated.updated };
    }
    entries.push({
      path: `/ressources/articles/${article.slug}`,
      date: article.date,
      updated: article.updated,
      locales: validLocales,
      byLocale,
    });
  }

  return entries;
}

export async function GET() {
  const sitemapLocales = getSitemapLocales();
  const articleEntries = await buildArticleEntries(sitemapLocales);
  const solutionEntries = buildSolutionEntries();
  const paths: PathEntry[] = [
    ...staticPaths.map((path) => ({ path })),
    ...servicePaths.map((path) => ({ path })),
    ...productPaths.map((path) => ({ path })),
    ...solutionEntries,
    ...articleEntries,
  ];

  const urlEntries = paths.flatMap((pObj) => {
    const p = pObj.path;
    const pathLocales = (pObj.locales?.length ? pObj.locales : sitemapLocales).filter(
      (locale) => sitemapLocales.includes(locale),
    );
    return pathLocales.map((locale) => {
      const basePath = p === "/" ? "" : p;
      const localized = basePath ? localizePath(basePath, locale) : "";
      const loc = `${BASE}/${locale}${localized}/`;
      const lastmodValue = lastmodFor(pObj, listingDateOf(articleEntries, locale), locale);
      const lastmodTag = lastmodValue
        ? `\n    <lastmod>${escapeXml(lastmodValue)}</lastmod>`
        : "";

      const alternates = [
        ...pathLocales.map((alt) => {
          const altPathBase = p === "/" ? "" : p;
          const altLocalized = altPathBase ? localizePath(altPathBase, alt) : "";
          const href = `${BASE}/${alt}${altLocalized}/`;
          const hreflang = hreflangFor(alt);
          return `    <xhtml:link rel="alternate" hreflang="${escapeXml(
            hreflang,
          )}" href="${escapeXml(href)}"/>`;
        }),
        (() => {
          const xDefaultLocale = pathLocales.includes(canonicalLocale)
            ? canonicalLocale
            : pathLocales[0];
          const altPathBase = p === "/" ? "" : p;
          const altLocalized = altPathBase
            ? localizePath(altPathBase, xDefaultLocale)
            : "";
          const href = `${BASE}/${xDefaultLocale}${altLocalized}/`;
          return `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(
            href,
          )}"/>`;
        })(),
      ].join("\n");

      return `  <url>
    <loc>${escapeXml(loc)}</loc>${lastmodTag}
${alternates}
  </url>`;
    });
  });

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urlEntries.join("\n")}
</urlset>`;

  return new NextResponse(sitemap, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
