import type { AttributionInput } from "./attribution-schema";

const clean = (value?: string) =>
  (value || "").replace(/[<>"'`\r\n\t]/g, "").trim();

/** Flat, readable fields for the lead e-mail (Formspark). */
export function flattenAttribution(attribution: AttributionInput) {
  if (!attribution) return {};
  const utm = attribution.utm || {};
  const utmLine = (["source", "medium", "campaign", "term", "content"] as const)
    .filter((key) => clean(utm[key]))
    .map((key) => `${key}=${clean(utm[key])}`)
    .join(" ");
  const out: Record<string, string> = {};
  if (clean(attribution.landingPage)) out.landingPage = clean(attribution.landingPage);
  if (clean(attribution.referrer)) out.firstReferrer = clean(attribution.referrer);
  if (utmLine) out.utm = utmLine;
  if (clean(attribution.gclid)) out.gclid = clean(attribution.gclid);
  if (attribution.pages?.length) {
    out.pagesViewed = attribution.pages.map(clean).filter(Boolean).join(" > ");
  }
  return out;
}
