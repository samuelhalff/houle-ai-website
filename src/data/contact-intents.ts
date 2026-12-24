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

type CommercialCopy = { Context: { Label: string; Hint: string }; Intents: Record<ContactIntent, string> };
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

/** Field label, hint and prefilled value for the contact form, or null without a known intent. */
export function intentContext(locale: string, search: string): { label: string; hint: string; value: string; intent: ContactIntent } | null {
  const intent = parseIntent(search);
  if (!intent) return null;
  const copy = COPY[locale] ?? COPY.fr;
  return { label: copy.Context.Label, hint: copy.Context.Hint, value: copy.Intents[intent], intent };
}
