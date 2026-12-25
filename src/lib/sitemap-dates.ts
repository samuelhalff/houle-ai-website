import { pageRevision } from "../data/content-revisions";
import type { Locale } from "./i18n-locales";

export type PathEntry = {
  path: string;
  date?: string;
  updated?: string;
  locales?: Locale[];
};

/**
 * Sitemap lastmod (app/sitemap.xml/route.ts). Page dates come from the
 * content records in src/data/content-revisions.json (dated when their text
 * changes), never from the build date; articles use `updated` or `date`.
 * The resources hub lists the articles: it changes when one is published or
 * revised, so its date is the latest of its own record and of the listing.
 */
export function lastmodFor(entry: PathEntry, listingDate?: string): string | undefined {
  if (entry.path.startsWith("/ressources/articles/")) return entry.updated || entry.date;
  const own = pageRevision(entry.path);
  if (entry.path === "/ressources" && listingDate) return [own, listingDate].filter(Boolean).sort().at(-1);
  return own;
}

/** Latest publication or revision date among the listed articles. */
export function listingDateOf(articles: PathEntry[]): string | undefined {
  return articles
    .map((a) => a.updated || a.date)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1);
}
