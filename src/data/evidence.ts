/**
 * Evidence classification for the examples the site shows.
 *
 * A case may be called a client project only when it is listed in
 * VERIFIED_PROJECTS with its evidence. Everything else is a typical
 * (illustrative) scenario, a decision guide or a type of engagement, and the
 * copy says so. Guard: scripts/unsupported-claims.test.js.
 */

export type VerifiedProject = {
  id: string;
  client?: string;
  /** What houle did, as stated publicly. */
  scope: string;
  /** Where the owner approved or the repo documents it. */
  evidence: string;
  revised: string;
  /** Article slugs that describe this project, if any. */
  articleSlugs: readonly string[];
};

export const VERIFIED_PROJECTS: readonly VerifiedProject[] = [
  {
    id: "hospital-liability",
    scope: "Ongoing automation of minor liability claims at a Swiss hospital, under review by its cloud committee",
    evidence: "Owner confirmation, 2026-12-25. No client name or results for publication.",
    revised: "2026-12-25",
    articleSlugs: ["tri-ia-cas-bagatelle-rc-institution-medicale"],
  },
  {
    id: "ark-fiduciaire",
    client: "Ark Fiduciaire",
    scope: "AI quote agent, part of the accounting automation, website",
    evidence: "DECISIONS.md 2026-11-23 (cross-site links approved by Sam); public/llms.txt, Related sites",
    revised: "2026-11-23",
    articleSlugs: [],
  },
];

/** Prefix of each case summary on the AI consulting page, per classification and locale. */
export const CASE_LABELS = {
  scenario: { fr: "Scénario type.", en: "Illustrative scenario.", de: "Typisches Szenario.", es: "Escenario tipo.", pt: "Cenário típico." },
  guide: { fr: "Guide de décision.", en: "Decision guide.", de: "Entscheidungshilfe.", es: "Guía de decisión.", pt: "Guia de decisão." },
  engagement: { fr: "Type de mission.", en: "Type of engagement.", de: "Art des Auftrags.", es: "Tipo de encargo.", pt: "Tipo de missão." },
  client: { fr: "Projet client.", en: "Client project.", de: "Kundenprojekt.", es: "Proyecto de cliente.", pt: "Projeto de cliente." },
} as const;
