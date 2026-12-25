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

/** Visible open/closed marker (CSS only, works without JavaScript). */
function Marker() {
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 inline-flex size-6 flex-none items-center justify-center rounded-full border border-foreground/30 text-foreground transition-transform group-open:rotate-45"
    >
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M3 8h10M8 3v10" />
      </svg>
    </span>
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
  columns = false,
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
  /** Long lists (home): two columns from md up. */
  columns?: boolean;
}) {
  if (!items.length) return null;
  const list = (
    <div className={columns ? "gap-4 md:columns-2 [&>details]:mb-4 [&>details]:break-inside-avoid" : "space-y-3"}>
      {items.map((entry) => (
        <details data-faq key={entry.question} className="group rounded-2xl border bg-background p-5 shadow-sm">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 [&::-webkit-details-marker]:hidden">
            <h3 className="text-base font-semibold text-foreground">{entry.question}</h3>
            <Marker />
          </summary>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">{entry.answer}</p>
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
          <div className={`mx-auto ${columns ? "max-w-[1200px]" : "max-w-[860px]"}`}>
            {heading("mb-8 text-center text-2xl font-semibold tracking-tight text-foreground sm:text-3xl")}
            {list}
          </div>
        </section>
      )}
    </>
  );
}
