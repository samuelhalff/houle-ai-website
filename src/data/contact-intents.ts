/**
 * Contact intents: which offer a visitor was reading when they clicked a
 * contact action. The CTA (src/components/site/contact-cta.tsx) adds
 * `?sujet=<intent>` to the contact URL; the contact form reads it after
 * hydration and prefills an editable "your enquiry is about" field, which
 * travels with the submission. Labels: src/translations/<locale>/commercial.json
 * (Intents, Context). Guard: scripts/commercial-journey.test.js.
 */
import fr from "../translations/fr/commercial.json";
import en from "../translations/en/commercial.json";
import de from "../translations/de/commercial.json";
import es from "../translations/es/commercial.json";
import pt from "../translations/pt/commercial.json";

export const CONTACT_INTENTS = [
  "ai-consulting",
  "ai-pilot",
  "microsoft-consulting",
  "ai-agents",
  "swiss-gpt",
  "chat-website",
  "word-addin",
  "outlook-addin",
] as const;
export type ContactIntent = (typeof CONTACT_INTENTS)[number];

export const CONTACT_INTENT_PARAM = "sujet";

/**
 * Next step shown on the contact form for each intent: the same commercial.json
 * key the offer page shows beside its contact action, so the contact page never
 * promises another next step (a pilot to a website visitor, a mock-up to a
 * consulting visitor). Guard: scripts/commercial-journey.test.js.
 */
export const INTENT_NEXT_STEP = {
  "ai-consulting": "NextStep",
  "ai-pilot": "PilotNextStep",
  "microsoft-consulting": "NextStep",
  "ai-agents": "NextStep",
  "swiss-gpt": "NextStep",
  "chat-website": "ChatNextStep",
  "word-addin": "NextStep",
  "outlook-addin": "NextStep",
} as const satisfies Record<ContactIntent, string>;
type NextStepKey = (typeof INTENT_NEXT_STEP)[ContactIntent];

type CommercialCopy = {
  Context: { Label: string; Hint: string };
  Intents: Record<ContactIntent, string>;
  Offer: Record<NextStepKey, string>;
};
const COPY: Record<string, CommercialCopy> = { fr, en, de, es, pt } as Record<string, CommercialCopy>;

/** Contact page URL for a locale, with the intent when known. */
export function contactHref(locale: string, intent?: ContactIntent): string {
  return `/${locale}/contact/${intent ? `?${CONTACT_INTENT_PARAM}=${intent}` : ""}`;
}

/** Intent from a query string ("?sujet=ai-agents"), or null when absent or unknown. */
export function parseIntent(search: string): ContactIntent | null {
  const value = new URLSearchParams(search).get(CONTACT_INTENT_PARAM);
  return value && (CONTACT_INTENTS as readonly string[]).includes(value) ? (value as ContactIntent) : null;
}

/** Field label, hint, prefilled value and next step for the contact form, or null without a known intent. */
export function intentContext(
  locale: string,
  search: string,
): { label: string; hint: string; value: string; nextStep: string; intent: ContactIntent } | null {
  const intent = parseIntent(search);
  if (!intent) return null;
  const copy = COPY[locale] ?? COPY.fr;
  return {
    label: copy.Context.Label,
    hint: copy.Context.Hint,
    value: copy.Intents[intent],
    nextStep: copy.Offer[INTENT_NEXT_STEP[intent]],
    intent,
  };
}
