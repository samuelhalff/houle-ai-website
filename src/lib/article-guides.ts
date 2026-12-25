import type { Locale } from "./i18n-locales";

export const GUIDE_SLUGS = {
  policy: "politique-usage-ia-clauses-gouvernance",
  evaluation: "evaluer-qualite-assistants-ia-tests-scoring-regression",
} as const;

export const guideLabels = {
  fr: { topics: "Par thème", policy: "Modèle de politique IA", evaluation: "Jeu de tests IA", download: "Télécharger", contents: "Sommaire", copy: "Copier le CSV", copied: "CSV copié", error: "Copie impossible. Téléchargez le CSV." },
  en: { topics: "By topic", policy: "AI policy template", evaluation: "AI test dataset", download: "Download", contents: "Contents", copy: "Copy CSV", copied: "CSV copied", error: "Copy failed. Download the CSV instead." },
  de: { topics: "Nach Thema", policy: "Vorlage für eine KI-Richtlinie", evaluation: "KI-Testdaten", download: "Herunterladen", contents: "Inhalt", copy: "CSV kopieren", copied: "CSV kopiert", error: "Kopieren fehlgeschlagen. Laden Sie die CSV-Datei herunter." },
  es: { topics: "Por tema", policy: "Modelo de política de IA", evaluation: "Datos de prueba para IA", download: "Descargar", contents: "Índice", copy: "Copiar CSV", copied: "CSV copiado", error: "No se pudo copiar. Descargue el CSV." },
  pt: { topics: "Por tema", policy: "Modelo de política de IA", evaluation: "Dados de teste para IA", download: "Descarregar", contents: "Índice", copy: "Copiar CSV", copied: "CSV copiado", error: "Não foi possível copiar. Descarregue o CSV." },
} satisfies Record<Locale, Record<string, string>>;

// Use the actual localised examples, including quoted commas in the CSV.
// Only these two editorial templates have a known, tested Markdown structure.
export function articleGuide(slug: string, body: string, locale: Locale) {
  const policy = slug === GUIDE_SLUGS.policy;
  if (!policy && slug !== GUIDE_SLUGS.evaluation) return null;
  const sections = body.split(/^## /m).slice(1).map((section) => ({
    title: section.split("\n")[0].trim(),
    content: section,
  }));
  const template = sections.find(({ content }) => policy ? /^> /m.test(content) : /^```/m.test(content));
  const checklist = sections.find(({ content }) => /^- \[ \]/m.test(content.split(/^### /m)[0]));
  if (!template || !checklist) return null;

  let text: string;
  if (policy) {
    text = template.content.split("\n").filter((line) => line.startsWith(">"))
      .map((line) => line.replace(/^> ?/, "").replaceAll("**", "").trimEnd()).join("\n");
  } else {
    // The thresholds table further down the same section has a different schema.
    const dataset = template.content.split(/\n\n/).find((block) => block.startsWith("| id |"));
    if (!dataset) return null;
    const rows = dataset.trim().split("\n");
    text = rows.filter((_, i) => i !== 1).map((line) =>
      line.slice(1, -1).split("|").map((cell) => `"${cell.trim().replaceAll('"', '""')}"`).join(","),
    ).join("\r\n");
  }
  const extension = policy ? "txt" : "csv";
  const headings = sections.map((section, i) => ({
    title: section.title,
    id: section === template ? "template" : section === checklist ? "checklist" : `section-${i + 1}`,
  }));
  return {
    headings,
    label: policy ? guideLabels[locale].policy : guideLabels[locale].evaluation,
    checklist: checklist.title,
    filename: `${slug}-${locale}.${extension}`,
    href: `data:text/${policy ? "plain" : "csv"};charset=utf-8,${encodeURIComponent("\uFEFF" + text)}`,
  };
}
