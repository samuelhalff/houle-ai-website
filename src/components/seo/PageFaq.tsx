import React from "react";
import StructuredData from "@/src/components/seo/StructuredData";
import { buildFAQPage, type FAQEntry } from "@/src/lib/structuredData";

/**
 * Visible FAQ block plus its FAQPage JSON-LD, rendered from the same entries
 * so the structured data always matches the text on the page. Questions are
 * H3 under an H2 section title; answers stay in the HTML (closed <details>
 * are still crawled). Data: `Faq` in each page's translation file, or
 * `faq` on each article in ressources.json.
 */
export function faqEntries(items: unknown): FAQEntry[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      const question = String(o.Question ?? o.q ?? "").trim();
      const answer = String(o.Answer ?? o.a ?? "").trim();
      return { question, answer };
    })
    .filter((e) => e.question && e.answer);
}

/** Chevron that turns on open (CSS only, works without JavaScript). */
function Marker() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="faq-chevron size-4 flex-none text-muted-foreground transition-transform duration-200 group-open:rotate-180 group-hover:text-foreground"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 6 8 10.5 12.5 6" />
    </svg>
  );
}

/**
 * The only FAQ implementation of the site (home, solutions, products,
 * services, contact, resources, articles): native <details>/<summary>, so
 * every answer is in the server HTML and opens without JavaScript, and one
 * FAQPage JSON-LD built from the same entries. Opens are tracked by
 * EngagementTracker through `data-faq`. Guard: src/components/seo/PageFaq.test.tsx
 * and scripts/check-built-site.mjs (built HTML).
 */
export default function PageFaq({
  title,
  subtitle,
  lastUpdated,
  items,
  nonce,
  className = "",
  compact = false,
  columns: _columns = false,
}: {
  title: string;
  subtitle?: string;
  /** "Last updated <date>" line: date of the last content revision
   * (src/data/content-revisions.json), never the build date. */
  lastUpdated?: string;
  items: FAQEntry[];
  nonce?: string;
  className?: string;
  /** Article layout: narrower, no tinted band. */
  compact?: boolean;
  /** Kept for callers; long lists now use the same single-column rows. */
  columns?: boolean;
}) {
  if (!items.length) return null;
  // Plain editorial accordion (same as ark-fid.ch, 25.12.2026): full-width
  // rows on a fine divider, 48 px rows, visible focus; no cards or shadows.
  const list = (
    <div className="faq-list border-t border-border">
      {items.map((entry) => (
        <details data-faq key={entry.question} className="faq-item group border-b border-border">
          <summary className="faq-summary flex min-h-12 cursor-pointer list-none items-center justify-between gap-6 py-4 text-left [&::-webkit-details-marker]:hidden">
            <h3 className="text-base font-medium leading-snug text-foreground sm:text-[17px]">{entry.question}</h3>
            <Marker />
          </summary>
          <p className="max-w-[68ch] pb-5 text-[15px] leading-relaxed text-muted-foreground sm:pr-10">{entry.answer}</p>
        </details>
      ))}
    </div>
  );
  const heading = (cls: string) => (
    <>
      <h2 className={cls}>{title}</h2>
      {subtitle ? <p className="-mt-4 mb-8 text-center text-base text-muted-foreground">{subtitle}</p> : null}
      {lastUpdated ? <p className="-mt-6 mb-8 text-center text-sm text-muted-foreground">{lastUpdated}</p> : null}
    </>
  );
  return (
    <>
      <StructuredData nonce={nonce} data={buildFAQPage(items)} />
      {compact ? (
        <section id="faq" className={`mt-10 ${className}`}>
          <h2 className="mb-4 text-xl font-semibold text-foreground">{title}</h2>
          {list}
        </section>
      ) : (
        <section id="faq" className={`bg-surface-tint/40 px-5 py-16 sm:px-8 ${className}`}>
          <div className="mx-auto max-w-[860px]">
            {heading("mb-8 text-center text-2xl font-semibold tracking-tight text-foreground sm:text-3xl")}
            {list}
          </div>
        </section>
      )}
    </>
  );
}
