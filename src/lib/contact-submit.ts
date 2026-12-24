/**
 * Contact form submission (src/components/ui/contact-form.tsx), kept out of
 * React so it can be tested with `node --test` against intercepted payloads.
 *
 * Consent is read again when the payload is serialised: after « Refuser »
 * (in this tab or another one), no automatic field leaves the browser, only
 * what the visitor typed.
 */
import { currentPageUrl, getAttributionPayload, type Attribution } from "./attribution";
import { flattenAttribution } from "./attribution-schema";
import { gaClientIdFromCookies, hasEffectiveConsent, readConsentChoice } from "./consent-mode";
import { FOUND_VIA_LABELS_FR, normalizeFoundVia } from "./found-via";

export type ContactFormData = {
  name: string;
  email: string;
  company?: string;
  phone?: string;
  message: string;
  consent: boolean;
  foundVia?: string;
  foundViaDetail?: string;
};

/** State read at serialisation time (never cached by the form). */
export type SubmissionContext = {
  consented: boolean;
  attribution: Attribution | null;
  pageUrl: string;
  gaClientId?: string;
};

/** Fields the site adds on its own; none of them may be sent after a refusal. */
export const AUTOMATIC_FIELDS = [
  "pageUrl",
  "landingPage",
  "firstReferrer",
  "utm",
  "gclid",
  "pagesViewed",
  "gaClientId",
] as const;

export function buildContactPayload(
  data: ContactFormData,
  ctx: SubmissionContext,
): Record<string, unknown> {
  const found = normalizeFoundVia(data.foundVia, data.foundViaDetail);
  const typed: Record<string, unknown> = {
    name: data.name.trim(),
    email: data.email.trim(),
    company: (data.company || "").trim(),
    phone: (data.phone || "").trim(),
    message: data.message.trim(),
    consent: data.consent,
    // French label for the notification email; detail only when given.
    ...(found.foundVia ? { foundVia: FOUND_VIA_LABELS_FR[found.foundVia] } : {}),
    ...(found.foundViaDetail ? { foundViaDetail: found.foundViaDetail } : {}),
  };
  if (!ctx.consented) return typed;
  return {
    ...typed,
    ...(ctx.pageUrl ? { pageUrl: ctx.pageUrl } : {}),
    // First-party attribution: pathnames/origins only (lib/attribution).
    ...flattenAttribution(ctx.attribution ?? undefined),
    ...(ctx.gaClientId ? { gaClientId: ctx.gaClientId } : {}),
  };
}

/**
 * Browser: consent and attribution as they are right now. Called by the form
 * when it serialises the submission, never earlier.
 */
export function readSubmissionContext(): SubmissionContext {
  const consented = hasEffectiveConsent();
  let gaClientId: string | undefined;
  if (consented) {
    try {
      gaClientId = gaClientIdFromCookies(document.cookie, readConsentChoice());
    } catch {
      gaClientId = undefined;
    }
  }
  return {
    consented,
    attribution: getAttributionPayload(consented),
    pageUrl: consented ? currentPageUrl() : "",
    gaClientId,
  };
}
