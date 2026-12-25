import { pageRevision } from "../data/content-revisions";
import type { Locale } from "./i18n-locales";

export type PathEntry = {
  path: string;
  date?: string;
  updated?: string;
  locales?: Locale[];
  /** Articles: each translation carries its own dates. */
  byLocale?: Partial<Record<Locale, { date?: string; updated?: string }>>;
};

function datesFor(entry: PathEntry, locale?: Locale) {
  return (locale && entry.byLocale?.[locale]) || entry;
}

/**
 * Sitemap lastmod (app/sitemap.xml/route.ts). Page dates come from the
 * content records in src/data/content-revisions.json (dated when their text
 * changes), never from the build date; articles use `updated` or `date`.
 * The resources hub lists the articles: it changes when one is published or
 * revised, so its date is the latest of its own record and of the listing.
 */
export function lastmodFor(entry: PathEntry, listingDate?: string, locale?: Locale): string | undefined {
  if (entry.path.startsWith("/ressources/articles/")) {
    const d = datesFor(entry, locale);
    return d.updated || d.date;
  }
  const own = pageRevision(entry.path);
  if (entry.path === "/ressources" && listingDate) return [own, listingDate].filter(Boolean).sort().at(-1);
  return own;
}

/** Latest publication or revision date among the articles listed in this language. */
export function listingDateOf(articles: PathEntry[], locale?: Locale): string | undefined {
  return articles
    .filter((a) => !locale || !a.locales || a.locales.includes(locale))
    .map((a) => datesFor(a, locale))
    .map((a) => a.updated || a.date)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1);
}
