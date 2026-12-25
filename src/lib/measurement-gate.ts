/**
 * The one consent gate for measurement events, applied by trackEvent
 * (src/lib/analytics.ts) when an event leaves, with consent read at that
 * moment (hasEffectiveConsent; DECISIONS.md 23.11.2026: granted until
 * « Refuser »).
 *
 * Under refusal nothing goes to Google (trackEvent stops before gtag and the
 * GTM layer, gtag.js/gtm.js are not loaded or opted out); PostHog still
 * receives the event, without any attribution: no intent, AI source,
 * campaign, click id or « found via » answer, and URLs cut to their path
 * (no query string, no fragment):
 * - PostHog: memory persistence, no replay (DECISIONS.md 23.11.2026);
 *   posthog-lazy applies stripAttributionProps to its automatic events too
 *   (before_send) and drops attribution-bearing queued calls.
 *
 * Dependency-free so it can be unit tested with `node --test`.
 */
export type MeasurementParams = Record<string, string | number | boolean>;

/**
 * Attribution keys, recognised by shape rather than by a list of names (a
 * leading "$" and the $initial_ / $session_entry_ copies included):
 * - intent, AI source, « found via »;
 * - campaign parameters: utm_*, lead_utm_*, gad_*, mc_cid/mc_eid, igshid;
 * - any click id: *clid, *clkid, *click_id/clickid, *cid (sccid, rdt_cid,
 *   mc_cid…), *braid (gbraid, wbraid), li_fat_id, epik;
 * - any referrer field: *referrer*, *referring*.
 */
export function isAttributionKey(key: string): boolean {
  const k = key.toLowerCase().replace(/^\$+/, "").replace(/^(initial_|session_entry_)/, "");
  return (
    /^(intent|ai_source|found_via|igshid|epik)$/.test(k) ||
    /^(lead_)?utm_|^gad_|^mc_(cid|eid)$/.test(k) ||
    /(clid|clkid|click_?id|cid|braid|fat_id)$/.test(k) ||
    /referr?er|referring/.test(k)
  );
}

export type GatedEvent = { params: MeasurementParams };

/**
 * A URL (http/https, parsed) reduced to origin + path, or a site path cut
 * before its query string and fragment; any other string unchanged.
 */
export function withoutQuery(value: string): string {
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      return `${url.origin}${url.pathname}`;
    } catch {
      return value.split(/[?#]/)[0];
    }
  }
  return value.startsWith("/") ? value.split(/[?#]/)[0] : value;
}

/** Plain object, from any realm (the GA layer may come from another context); not a Date or other instance. */
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === "[object Object]" && !Array.isArray(value);

/** True if a value (or nested object, keys included) carries attribution or a URL query. */
export function hasAttribution(value: unknown): boolean {
  if (typeof value === "string") return withoutQuery(value) !== value;
  if (Array.isArray(value)) return value.some(hasAttribution);
  if (!isPlainObject(value)) return false;
  return Object.entries(value).some(
    ([key, v]) => isAttributionKey(key) || withoutQuery(key) !== key || hasAttribution(v),
  );
}

/**
 * The one sanitizer used after « Refuser » (GA/GTM events and queued
 * commands, PostHog calls and before_send): recursively drops attribution
 * keys and cuts the query and fragment of every URL, in values and in keys.
 * Dates and other instances (timestamps) are kept as they are.
 */
export function stripAttributionProps<T>(value: T): T {
  if (typeof value === "string") return withoutQuery(value) as T;
  if (Array.isArray(value)) return value.map(stripAttributionProps) as T;
  if (!isPlainObject(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    if (isAttributionKey(key)) continue;
    out[withoutQuery(key)] = stripAttributionProps(v);
  }
  return out as T;
}

export function gateMeasurement(params: MeasurementParams | undefined, consented: boolean): GatedEvent {
  const all = params ?? {};
  return { params: consented ? all : stripAttributionProps(all) };
}
