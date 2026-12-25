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
    <a href={`/${locale}/ressources/articles/${QUOTE_CASE_SLUG}/`} className="inline-block py-2 font-medium text-brand-hover underline underline-offset-4 dark:text-brand">
      {label[locale]} <span aria-hidden="true">→</span>
    </a>
  );
}

export default function QuoteWorkflow({ locale, showLink = true }: { locale: Locale; showLink?: boolean }) {
  const copy = workflow[locale];
  return (
    <section id="quote-workflow" className="border-l-2 border-brand py-2 pl-5 sm:pl-8">
      <h2 className="max-w-[28ch] text-balance text-2xl font-semibold tracking-tight sm:text-3xl">{copy.title}</h2>
      <ol className="mt-5 space-y-4 text-sm leading-6 text-foreground-secondary sm:text-base">
        {copy.steps.map((step, index) => (
          <li key={step} className="flex items-baseline gap-4">
            <span aria-hidden="true" className="font-mono text-sm text-brand-hover dark:text-brand">0{index + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-x-6">
        <QuoteCaseLink locale={locale} />
        {showLink && (
          <Link href={`/${locale}/products/ai-agents/`} prefetch={false} className="py-2 text-sm underline underline-offset-4">
            {copy.link}
          </Link>
        )}
      </div>
    </section>
  );
}
