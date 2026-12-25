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
import { z } from "zod";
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
  /** « Votre demande concerne » (?sujet=), prefilled and editable: typed by the visitor. */
  context?: string;
  /** Intent key from ?sujet= (analytics parameter only, never in the payload). */
  intent?: string;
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
    ...(data.context?.trim() ? { context: data.context.trim() } : {}),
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

// ---------------------------------------------------------------------------
// Sending (A6): one request at a time, a timeout, success only on a 2xx from
// Formspark, and exactly one generate_lead per confirmed success.
// ---------------------------------------------------------------------------

export const FORMSPARK_ACTION_URL = "https://api.formspark.io/87gnJVqRJ";
export const CONTACT_MESSAGE_MAX = 500;
export const CONTACT_SUBMIT_TIMEOUT_MS = 20000;

/** success: Formspark confirmed; error: nothing confirmed, input kept; busy: a send is already running. */
export type SubmitOutcome = "success" | "error" | "busy";

type Track = (name: string, params: Record<string, string>) => void;

export type ContactSubmitterDeps = {
  fetchImpl: typeof fetch;
  track: Track;
  /** Read at send time (readSubmissionContext in the browser). */
  readContext: () => SubmissionContext;
  formLocation: () => string;
  timeoutMs?: number;
};

/**
 * Intent (?sujet=) is automatic attribution: reported to analytics only under
 * effective consent and only while the visitor kept the prefilled subject
 * (a cleared field drops it).
 */
export function leadIntent(data: ContactFormData, ctx: SubmissionContext): string | undefined {
  if (!ctx.consented || !data.intent || !data.context?.trim()) return undefined;
  return data.intent;
}

export function createContactSubmitter(deps: ContactSubmitterDeps) {
  let inFlight = false;
  return async function submit(data: ContactFormData): Promise<SubmitOutcome> {
    if (inFlight) return "busy";
    inFlight = true;
    const location = deps.formLocation();
    try {
      const ctx = deps.readContext();
      const payload = buildContactPayload(data, ctx);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? CONTACT_SUBMIT_TIMEOUT_MS);
      let ok = false;
      try {
        const response = await deps.fetchImpl(FORMSPARK_ACTION_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        ok = response.ok;
      } finally {
        clearTimeout(timer);
      }
      if (!ok) throw new Error("Formspark did not confirm the submission");
      const found = normalizeFoundVia(data.foundVia, data.foundViaDetail);
      // Consent read again after the response: a refusal during the POST wins.
      const intent = leadIntent(data, deps.readContext());
      deps.track("generate_lead", {
        // Standard GA4 conversion; the site-specific name travels as a parameter.
        lead_name: "houle_contact_form",
        method: "contact_form",
        form_location: location,
        // Select value only: the free-text detail never goes to analytics.
        ...(found.foundVia ? { found_via: found.foundVia } : {}),
        ...(intent ? { intent } : {}),
      });
      return "success";
    } catch {
      deps.track("form_submit_error", { method: "contact_form", form_location: location });
      return "error";
    } finally {
      inFlight = false;
    }
  };
}

export type ContactErrors = {
  required: string;
  invalidEmail: string;
  maxLength: string;
  consent: string;
};

/**
 * Required: name, e-mail, message and the contact consent. Spaces alone never
 * satisfy a required field; the message limit counts the trimmed text.
 */
export function createContactSchema(errors: ContactErrors) {
  return z.object({
    name: z.string().trim().min(1, { message: errors.required }),
    email: z.string().trim().min(1, { message: errors.required }).email({ message: errors.invalidEmail }),
    company: z.string().optional(),
    phone: z.string().optional(),
    // Optional, never validated: it must not block a submission.
    foundVia: z.string().optional(),
    foundViaDetail: z.string().optional(),
    // Offer the visitor came from (?sujet=), prefilled and editable.
    context: z.string().max(200).optional(),
    message: z
      .string()
      .trim()
      .min(1, { message: errors.required })
      .max(CONTACT_MESSAGE_MAX, { message: errors.maxLength }),
    consent: z.boolean().refine((val) => val === true, { message: errors.consent }),
  });
}
