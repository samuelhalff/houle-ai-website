/**
 * Substantive revision dates of the site's content records
 * (content-revisions.json), and the page dates derived from them: sitemap
 * lastmod, the home FAQ and solution pages' "last updated" lines. Never the
 * build date. Articles keep their own `updated || date`.
 * Maintenance: node scripts/content-revisions.js [--write].
 * Guard: scripts/content-revisions.test.js.
 */
import data from "./content-revisions.json";

type RevisionRecord = { date: string; namespaces?: string[]; section?: string; hash?: string; source?: string };
const RECORDS = data.records as Record<string, RevisionRecord>;
const PAGES = data.pages as Record<string, string[]>;

/** Date (YYYY-MM-DD) of one record. */
export function recordRevision(id: string): string {
  const record = RECORDS[id];
  if (!record) throw new Error(`Unknown content record ${id}`);
  return record.date;
}

/** Latest revision among a page's content records; solution pages share "/solutions/*". */
export function pageRevision(pagePath: string): string | undefined {
  const key = PAGES[pagePath] ? pagePath : pagePath.startsWith("/solutions/") ? "/solutions/*" : null;
  if (!key) return undefined;
  return PAGES[key].map(recordRevision).sort().at(-1);
}

/** A revision date for display: "24.12.2026" style (day) or "décembre 2026" (month). */
export function formatRevision(locale: string, isoDate: string, style: "day" | "month" = "day"): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  const options: Intl.DateTimeFormatOptions =
    style === "day"
      ? { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }
      : { month: "long", year: "numeric", timeZone: "UTC" };
  return new Intl.DateTimeFormat(locale, options).format(date);
}

export const CONTENT_PAGES = Object.keys(PAGES);
