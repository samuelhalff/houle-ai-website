/**
 * The one consent gate for measurement events, applied by trackEvent
 * (src/lib/analytics.ts) when an event leaves, with consent read at that
 * moment (hasEffectiveConsent; DECISIONS.md 23.11.2026: granted until
 * « Refuser »).
 *
 * Under refusal the event still leaves, without any attribution: no intent,
 * AI source, campaign, click id or « found via » answer, and URLs cut to
 * their path (no query string, no fragment):
 * - GA4/GTM: Consent Mode (denied) turns it into a cookieless ping;
 * - PostHog: memory persistence, no replay (DECISIONS.md 23.11.2026);
 *   posthog-lazy applies stripAttributionProps to its automatic events too
 *   (before_send) and drops attribution-bearing queued calls.
 *
 * Dependency-free so it can be unit tested with `node --test`.
 */
export type MeasurementParams = Record<string, string | number | boolean>;

/** Attribution parameters never sent after « Refuser ». */
export const ATTRIBUTION_PARAM = /^(intent|ai_source|found_via|gclid|lead_utm_[a-z]+|utm_[a-z]+)$/;

export type GatedEvent = { params: MeasurementParams };

/** URL or path value without its query string and fragment. */
function withoutQuery(value: string): string {
  return /^(https?:\/\/|\/)/.test(value) ? value.split(/[?#]/)[0] : value;
}

export function gateMeasurement(params: MeasurementParams | undefined, consented: boolean): GatedEvent {
  const all = params ?? {};
  if (consented) return { params: all };
  const out: MeasurementParams = {};
  for (const [key, value] of Object.entries(all)) {
    if (ATTRIBUTION_PARAM.test(key)) continue;
    out[key] = typeof value === "string" ? withoutQuery(value) : value;
  }
  return { params: out };
}

/**
 * PostHog properties set by the library itself that carry attribution:
 * referrer and referring domain, campaign and click ids, and their $initial_
 * copies.
 */
const POSTHOG_ATTRIBUTION = /^\$?(initial_|session_entry_)?(referrer|referring_domain|utm_[a-z_]+|gclid|gad_source|gbraid|wbraid|fbclid|msclkid|dclid|li_fat_id|ttclid|twclid|mc_cid|igshid)$/;

/** Plain object, from any realm (the GA layer may come from another context); not a Date or other instance. */
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === "[object Object]" && !Array.isArray(value);

/** True if a value (or nested object) carries attribution or a URL query. */
export function hasAttribution(value: unknown): boolean {
  if (typeof value === "string") return /^(https?:\/\/|\/)[^?#]*[?#]/.test(value);
  if (Array.isArray(value)) return value.some(hasAttribution);
  if (!isPlainObject(value)) return false;
  return Object.entries(value).some(
    ([key, v]) => ATTRIBUTION_PARAM.test(key) || POSTHOG_ATTRIBUTION.test(key) || hasAttribution(v),
  );
}

/** Copy of PostHog properties without attribution; URLs cut to their path. Nested objects ($set…) too. */
export function stripAttributionProps<T>(value: T): T {
  if (typeof value === "string") return withoutQuery(value) as T;
  if (Array.isArray(value)) return value.map(stripAttributionProps) as T;
  // Dates and other instances (timestamps) are kept as they are.
  if (!isPlainObject(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    if (ATTRIBUTION_PARAM.test(key) || POSTHOG_ATTRIBUTION.test(key)) continue;
    out[key] = stripAttributionProps(v);
  }
  return out as T;
}
