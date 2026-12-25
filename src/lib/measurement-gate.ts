/**
 * The one consent gate for measurement events, applied by trackEvent
 * (src/lib/analytics.ts) when an event leaves, with consent read at that
 * moment (hasEffectiveConsent; DECISIONS.md 23.11.2026: granted until
 * « Refuser »).
 *
 * Under refusal:
 * - PostHog gets nothing (posthog-lazy also drops queued calls and filters
 *   automatic events in before_send);
 * - GA4/GTM still receive the event, which Consent Mode (denied) turns into a
 *   cookieless ping, but without any attribution: no intent, AI source,
 *   campaign, click id or « found via » answer, and URLs cut to their path
 *   (no query string, no fragment).
 *
 * Dependency-free so it can be unit tested with `node --test`.
 */
export type MeasurementParams = Record<string, string | number | boolean>;

/** Attribution parameters never sent after « Refuser ». */
export const ATTRIBUTION_PARAM = /^(intent|ai_source|found_via|gclid|lead_utm_[a-z]+|utm_[a-z]+)$/;

export type GatedEvent = { params: MeasurementParams; posthog: boolean };

/** URL or path value without its query string and fragment. */
function withoutQuery(value: string): string {
  return /^(https?:\/\/|\/)/.test(value) ? value.split(/[?#]/)[0] : value;
}

export function gateMeasurement(params: MeasurementParams | undefined, consented: boolean): GatedEvent {
  const all = params ?? {};
  if (consented) return { params: all, posthog: true };
  const out: MeasurementParams = {};
  for (const [key, value] of Object.entries(all)) {
    if (ATTRIBUTION_PARAM.test(key)) continue;
    out[key] = typeof value === "string" ? withoutQuery(value) : value;
  }
  return { params: out, posthog: false };
}
