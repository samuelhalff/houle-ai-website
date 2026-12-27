import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { getTranslations, type Locale } from "@/src/lib/i18n";
import { getCspNonce } from "@/src/lib/csp";
import { generateMetadataForPage } from "@/src/lib/metadata";
import StructuredData from "@/src/components/seo/StructuredData";
import { buildBreadcrumbList } from "@/src/lib/structuredData";
import PageHero from "@/src/components/site/page-hero";
import Reveal from "@/src/components/motion/reveal";
import { PRODUCTS } from "@/src/lib/catalogue";

export const revalidate = false;

export async function generateMetadata(
  props: { params: Promise<{ locale: string }> }
): Promise<Metadata> {
  const { locale } = await props.params;
  return await generateMetadataForPage(locale as Locale, "/products");
}

export default async function ProductsPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params;
  const nonce = await getCspNonce();

  const baseUrl = "https://houle.ai";
  const localePrefix = `/${locale}`;

  const pageTitle =
    locale === "fr" ? "Nos produits"
    : locale === "de" ? "Unsere Produkte"
    : locale === "es" ? "Nuestros productos"
    : locale === "pt" ? "Nossos produtos"
    : "Our products";

  const pageEyebrow =
    locale === "fr" ? "Produits"
    : locale === "de" ? "Produkte"
    : locale === "es" ? "Productos"
    : locale === "pt" ? "Produtos"
    : "Products";

  const pageIntro =
    locale === "fr"
      ? "Des produits IA prêts à l'emploi : add-ins pour Microsoft 365, modèles d'IA exécutés chez des fournisseurs de cloud suisses pour que vos données restent en Suisse, et sites web que vous modifiez vous-même par chat. Mandat en cours pour un établissement hospitalier suisse."
    : locale === "de"
      ? "Einsatzbereite KI-Produkte: Add-Ins für Microsoft 365, KI-Modelle bei Schweizer Cloud-Anbietern, damit Ihre Daten in der Schweiz bleiben, und Websites, die Sie selbst per Chat ändern. Laufender Auftrag für ein Schweizer Spital."
    : locale === "es"
      ? "Productos de IA listos para usar: complementos para Microsoft 365, modelos de IA en proveedores de nube suizos para que sus datos se queden en Suiza y sitios web que usted mismo edita por chat. Proyecto en curso para un hospital suizo."
    : locale === "pt"
      ? "Produtos de IA prontos a usar: complementos para Microsoft 365, modelos de IA em fornecedores de cloud suíços para que os seus dados fiquem na Suíça e sites que altera por chat. Projeto em curso para um hospital suíço."
    : "Ready-to-use AI products: add-ins for Microsoft 365, AI models run on Swiss cloud providers so your data stays in Switzerland, and websites you update yourself by chat. Ongoing engagement for a Swiss hospital.";

  const learnMore =
    locale === "fr" ? "En savoir plus"
    : locale === "de" ? "Mehr erfahren"
    : locale === "es" ? "Saber más"
    : locale === "pt" ? "Saiba mais"
    : "Learn more";

  // Card copy for the products that have one; the list itself, its order and
  // the names come from the catalogue (src/lib/catalogue.ts).
  const cards = [
    {
      href: `${localePrefix}/products/ai-agents/`,
      eyebrow: locale === "de" ? "KI" : locale === "en" ? "AI" : "IA",
      description:
        locale === "fr"
          ? "Automatisez un processus défini, comme qualifier une demande et préparer une fiche Odoo pour validation humaine."
        : locale === "de"
          ? "Automatisieren Sie einen definierten Ablauf: etwa eine Anfrage qualifizieren und einen Odoo-Datensatz zur menschlichen Prüfung vorbereiten."
        : locale === "es"
          ? "Automatice un proceso definido, como clasificar una solicitud y preparar una ficha en Odoo para su revisión humana."
        : locale === "pt"
          ? "Automatize um processo definido, como qualificar um pedido e preparar uma ficha no Odoo para validação humana."
        : "Automate a defined workflow, such as qualifying a request and preparing an Odoo record for human review.",
    },
    {
      href: `${localePrefix}/products/word-addin/`,
      eyebrow: "Word",
      title:
        locale === "fr" ? "Add-in Word"
        : locale === "de" ? "Word Add-in"
        : locale === "es" ? "Complemento de Word"
        : locale === "pt" ? "Suplemento do Word"
        : "Word Add-in",
      description:
        locale === "fr"
          ? "Préparez ou reformulez une clause dans Word, puis comparez le résultat avec le document d’origine avant de le valider."
        : locale === "de"
          ? "Erstellen oder überarbeiten Sie eine Klausel in Word und gleichen Sie das Ergebnis vor der Freigabe mit dem Original ab."
        : locale === "es"
          ? "Redacte o reformule una cláusula en Word y compare el resultado con el documento original antes de aprobarlo."
        : locale === "pt"
          ? "Redija ou reformule uma cláusula no Word e compare o resultado com o documento original antes de o aprovar."
        : "Draft or revise a clause in Word, then compare the result with the original document before approving it.",
    },
    {
      href: `${localePrefix}/products/outlook-addin/`,
      eyebrow: "Outlook",
      title:
        locale === "fr" ? "Add-in Outlook"
        : locale === "de" ? "Outlook Add-in"
        : locale === "es" ? "Complemento de Outlook"
        : locale === "pt" ? "Suplemento do Outlook"
        : "Outlook Add-in",
      description:
        locale === "fr"
          ? "Résumez un échange, repérez les pièces manquantes et préparez une relance dans Outlook. Vous relisez le message avant de l’envoyer."
        : locale === "de"
          ? "Fassen Sie einen Mailverlauf zusammen, erkennen Sie fehlende Belege und entwerfen Sie eine Nachfrage in Outlook. Sie prüfen die Nachricht vor dem Versand."
        : locale === "es"
          ? "Resuma una conversación, detecte documentos pendientes y prepare un recordatorio en Outlook. Revise el mensaje antes de enviarlo."
        : locale === "pt"
          ? "Resuma uma conversa, identifique documentos em falta e prepare um lembrete no Outlook. Reveja a mensagem antes de a enviar."
        : "Summarise an email thread, identify missing documents and draft a follow-up in Outlook. You review the message before sending it.",
    },
    {
      href: `${localePrefix}/products/swiss-gpt/`,
      eyebrow: "GPT",
      title: "Swiss GPT",
      description:
        locale === "fr"
          ? "Posez des questions à partir de documents internes dans un chat GPT hébergé en Suisse. Les accès, les données et le modèle dépendent de votre configuration."
        : locale === "de"
          ? "Stellen Sie Fragen zu internen Dokumenten in einem in der Schweiz gehosteten GPT-Chat. Zugriffe, Daten und Modell hängen von Ihrer Konfiguration ab."
        : locale === "es"
          ? "Haga preguntas sobre documentos internos en un chat GPT alojado en Suiza. Los accesos, los datos y el modelo dependen de su configuración."
        : locale === "pt"
          ? "Faça perguntas sobre documentos internos num chat GPT alojado na Suíça. Os acessos, os dados e o modelo dependem da sua configuração."
        : "Ask questions about internal documents in a Swiss-hosted GPT chat. Access, data handling and the model depend on your configuration.",
    },
    {
      href: `${localePrefix}/products/chat-website/`,
      eyebrow: "Web",
      title:
        locale === "fr" ? "Site web géré par chat"
        : locale === "de" ? "Website mit Chat-Pflege"
        : locale === "es" ? "Sitio web gestionado por chat"
        : locale === "pt" ? "Site gerido por chat"
        : "Chat-managed website",
      description:
        locale === "fr"
          ? "Nous créons votre site, puis vous le modifiez vous-même en écrivant à ChatGPT ou Claude depuis votre téléphone. Chaque changement est vérifié avant sa mise en ligne."
        : locale === "de"
          ? "Wir erstellen Ihre Website, danach ändern Sie sie selbst, indem Sie ChatGPT oder Claude auf dem Handy schreiben. Jede Änderung wird vor der Veröffentlichung geprüft."
        : locale === "es"
          ? "Creamos su sitio y después usted lo modifica escribiendo a ChatGPT o Claude desde el móvil. Cada cambio se comprueba antes de publicarse."
        : locale === "pt"
          ? "Criamos o seu site e depois é você que o altera, escrevendo ao ChatGPT ou ao Claude no telemóvel. Cada alteração é verificada antes de ser publicada."
        : "We build your site, then you change it yourself by texting ChatGPT or Claude from your phone. Every change is checked before it goes live.",
    },
  ];

  const l = locale as Locale;
  const products = PRODUCTS.map((entry) => {
    const href = `${localePrefix}${entry.path}`;
    const card = cards.find((c) => c.href === href);
    return {
      href,
      eyebrow: card?.eyebrow ?? entry.title[l],
      title: entry.title[l],
      description: card?.description ?? entry.description[l],
    };
  });

  const breadcrumbJsonLd = buildBreadcrumbList([
    { name: pageTitle, item: `${baseUrl}${localePrefix}/products/` },
  ]);

  return (
    <div>
      <StructuredData nonce={nonce} data={[breadcrumbJsonLd]} />

      <div className="abstract-background">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <PageHero
            eyebrow={pageEyebrow}
            title={pageTitle}
            description={pageIntro}
          />
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <Reveal>
          <div className="grid gap-5 pb-20 sm:grid-cols-2">
            {products.map((product, i) => (
              <Link
                key={product.href}
                href={product.href}
                prefetch={false}
                className="group flex flex-col rounded-2xl border bg-card p-8 shadow-sm transition-all duration-300 hover:border-brand/30 hover:shadow-md"
              >
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-brand-hover dark:text-brand">
                  {product.eyebrow}
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                  {product.title}
                </h2>
                <p className="mt-3 flex-1 text-sm leading-7 text-muted-foreground">
                  {product.description}
                </p>
                <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-brand transition-[gap] duration-200 group-hover:gap-2.5">
                  {learnMore}
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M2 7h10M8 3l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </Link>
            ))}
          </div>
        </Reveal>
      </div>
    </div>
  );
}
