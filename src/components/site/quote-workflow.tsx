import { QUOTE_CASE_SLUG } from "@/src/data/evidence";
import Link from "next/link";
import type { Locale } from "@/src/lib/i18n-locales";

// The verified quote agent in src/data/evidence.ts. Keep the public summary anonymous.
const workflow = {
  fr: {
    title: "L’agent de devis que nous avons déployé en fiduciaire",
    steps: [
      "L’agent demande au prospect les services souhaités et le volume à traiter.",
      "Il crée une fiche dans Odoo avec les échanges et une première estimation du périmètre.",
      "Un conseiller vérifie le dossier et approuve le devis avant l’envoi.",
    ],
    link: "Découvrir les agents IA",
  },
  en: {
    title: "A quoting agent we deployed for an accounting firm",
    steps: [
      "The agent asks which services the prospect needs and what volume of work to expect.",
      "It creates an Odoo record with the conversation and a first estimate of the scope.",
      "An adviser reviews the record and approves the quote before it goes out.",
    ],
    link: "Explore AI agents",
  },
  de: {
    title: "Unser Offertassistent bei einer Treuhandfirma",
    steps: [
      "Der Agent fragt, welche Leistungen gewünscht sind und wie viel Arbeit anfällt.",
      "Er erfasst das Gespräch und eine erste Einschätzung des Aufwands in Odoo.",
      "Eine Fachperson prüft das Dossier und gibt die Offerte vor dem Versand frei.",
    ],
    link: "KI-Agenten kennenlernen",
  },
  es: {
    title: "Nuestro agente de presupuestos en una asesoría contable",
    steps: [
      "El agente pregunta qué servicios necesita el interesado y qué volumen de trabajo prevé.",
      "Crea una ficha en Odoo con la conversación y una primera estimación del alcance.",
      "Un asesor revisa la ficha y aprueba el presupuesto antes del envío.",
    ],
    link: "Conocer los agentes de IA",
  },
  pt: {
    title: "O nosso agente de orçamentos num gabinete de contabilidade",
    steps: [
      "O agente pergunta ao interessado de que serviços precisa e qual o volume de trabalho previsto.",
      "Cria uma ficha no Odoo com a conversa e uma primeira estimativa do trabalho.",
      "Um consultor verifica a ficha e aprova o orçamento antes do envio.",
    ],
    link: "Conhecer os agentes de IA",
  },
};

export function QuoteCaseLink({ locale }: { locale: Locale }) {
  const label = {
    fr: "Étude de cas en fiduciaire · du premier contact au devis",
    en: "Accounting case study · from first enquiry to quote",
    de: "Fallstudie aus der Treuhandpraxis · von der Anfrage zur Offerte",
    es: "Caso de asesoría contable · de la consulta al presupuesto",
    pt: "Caso de contabilidade · do primeiro contacto ao orçamento",
  };
  return (
    <a href={`/${locale}/ressources/articles/${QUOTE_CASE_SLUG}/`} className="inline-block min-h-11 py-2.5 font-medium text-brand-hover underline underline-offset-4 dark:text-brand">
      {label[locale]} <span aria-hidden="true">→</span>
    </a>
  );
}

export default function QuoteWorkflow({ locale, showLink = true }: { locale: Locale; showLink?: boolean }) {
  const copy = workflow[locale];
  return (
    <section id="quote-workflow" className="min-w-0 border-t-2 border-brand bg-surface-tint px-5 py-6 sm:p-8">
      <h2 className="max-w-[28ch] text-balance text-2xl font-semibold tracking-tight sm:text-3xl">{copy.title}</h2>
      <ol className="mt-6 text-base leading-6 text-foreground">
        {copy.steps.map((step, index) => (
          <li key={step} className="relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-4 pb-5 last:pb-0">
            {index < copy.steps.length - 1 && (
              <span aria-hidden="true" className="absolute bottom-0 left-4 top-8 border-l border-brand/60" />
            )}
            <span
              aria-hidden="true"
              className={index === copy.steps.length - 1
                ? "grid size-8 place-items-center rounded-full bg-foreground text-background"
                : "grid size-8 place-items-center rounded-full border border-brand font-mono text-sm text-brand-hover dark:text-brand"}
            >
              {index === copy.steps.length - 1 ? (
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m3 10 5 5 9-10" />
                </svg>
              ) : index + 1}
            </span>
            <span className={index === copy.steps.length - 1 ? "pt-1 font-medium" : "pt-1"}>{step}</span>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 border-t border-foreground/20 pt-3">
        <QuoteCaseLink locale={locale} />
        {showLink && (
          <Link href={`/${locale}/products/ai-agents/`} prefetch={false} className="inline-flex min-h-11 items-center py-2 text-sm underline underline-offset-4">
            {copy.link}
          </Link>
        )}
      </div>
    </section>
  );
}
