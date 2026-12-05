/**
 * Optional « Comment nous avez-vous trouvés ? » field of the contact form.
 *
 * The select value goes to the Formspark email (French label) and,
 * alone, to the generate_lead analytics event as `found_via`. The free-text
 * detail may hold personal data: it goes to the email only, never to analytics.
 *
 * No imports: used by the client form and node tests.
 */
export const FOUND_VIA_VALUES = [
  "google",
  "ai_assistant",
  "linkedin",
  "recommendation",
  "other",
] as const;

export type FoundVia = (typeof FOUND_VIA_VALUES)[number];

/** Values that show the « Précisez (facultatif) » input. */
export const FOUND_VIA_WITH_DETAIL: ReadonlySet<string> = new Set([
  "ai_assistant",
  "other",
]);

export const FOUND_VIA_DETAIL_MAX = 200;

/** French labels for the notification email (read by the team). */
export const FOUND_VIA_LABELS_FR: Record<FoundVia, string> = {
  google: "Google",
  ai_assistant: "ChatGPT / autre assistant IA",
  linkedin: "LinkedIn",
  recommendation: "Recommandation",
  other: "Autre",
};

export function isFoundVia(value: unknown): value is FoundVia {
  return (
    typeof value === "string" &&
    (FOUND_VIA_VALUES as readonly string[]).includes(value)
  );
}

/**
 * Lenient normalisation: an unknown value or a stray detail is dropped, never
 * rejected, so this optional field can never block a submission.
 */
export function normalizeFoundVia(
  value: unknown,
  detail: unknown,
): { foundVia?: FoundVia; foundViaDetail?: string } {
  if (!isFoundVia(value)) return {};
  if (!FOUND_VIA_WITH_DETAIL.has(value) || typeof detail !== "string") {
    return { foundVia: value };
  }
  const clean = detail
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, FOUND_VIA_DETAIL_MAX)
    .trim();
  return clean ? { foundVia: value, foundViaDetail: clean } : { foundVia: value };
}
