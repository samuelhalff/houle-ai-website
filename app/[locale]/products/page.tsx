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
      ? "Des produits IA prêts à l'emploi : add-ins pour Microsoft 365, modèles d'IA exécutés chez des fournisseurs de cloud suisses pour que vos données restent en Suisse, et sites web que vous modifiez vous-même par chat. Nous travaillons avec un établissement hospitalier suisse pour automatiser le traitement des petits sinistres de responsabilité civile. Le comité cloud de l’établissement examine le projet."
    : locale === "de"
      ? "Einsatzbereite KI-Produkte: Add-Ins für Microsoft 365, KI-Modelle bei Schweizer Cloud-Anbietern, damit Ihre Daten in der Schweiz bleiben, und Websites, die Sie selbst per Chat ändern. Wir arbeiten mit einem Schweizer Spital daran, die Bearbeitung kleiner Haftpflichtfälle zu automatisieren. Das Cloud-Gremium des Spitals prüft das Projekt."
    : locale === "es"
      ? "Productos de IA listos para usar: complementos para Microsoft 365, modelos de IA en proveedores de nube suizos para que sus datos se queden en Suiza y sitios web que usted mismo edita por chat. Trabajamos con un hospital suizo para automatizar la tramitación de pequeños siniestros de responsabilidad civil. El comité de la nube del hospital está revisando el proyecto."
    : locale === "pt"
      ? "Produtos de IA prontos a usar: complementos para Microsoft 365, modelos de IA em fornecedores de cloud suíços para que os seus dados fiquem na Suíça e sites que altera por chat. Estamos a trabalhar com um hospital suíço para automatizar o tratamento de pequenos sinistros de responsabilidade civil. O comité de cloud do hospital está a analisar o projeto."
    : "Ready-to-use AI products: add-ins for Microsoft 365, AI models run on Swiss cloud providers so your data stays in Switzerland, and websites you update yourself by chat. We are working with a Swiss hospital to automate the processing of minor liability claims. The hospital’s cloud committee is reviewing the project.";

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
          ? "Assistant IA pour Word qui améliore votre rédaction, génère du contenu et automatise vos tâches de traitement de texte."
        : locale === "de"
          ? "KI-Assistent für Word, der Ihr Schreiben verbessert, Inhalte generiert und Textverarbeitungsaufgaben automatisiert."
        : locale === "es"
          ? "Asistente de IA para Word que mejora su escritura, genera contenido y automatiza sus tareas de procesamiento de textos."
        : locale === "pt"
          ? "Assistente de IA para Word que melhora sua escrita, gera conteúdo e automatiza suas tarefas de processamento de texto."
        : "Intelligent AI assistant for Word that enhances your writing, generates content, and automates your word processing tasks.",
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
          ? "Boostez votre productivité email : réponses automatiques, résumés de messages et gestion intelligente de votre boîte de réception."
        : locale === "de"
          ? "Steigern Sie Ihre E-Mail-Produktivität: automatische Antworten, Nachrichtenzusammenfassungen und intelligente Verwaltung Ihres Posteingangs."
        : locale === "es"
          ? "Aumente su productividad de correo: respuestas automáticas, resúmenes de mensajes y gestión inteligente de su bandeja de entrada."
        : locale === "pt"
          ? "Aumente sua produtividade de e-mail: respostas automáticas, resumos de mensagens e gerenciamento inteligente da sua caixa de entrada."
        : "Boost your email productivity with AI: automatic replies, message summaries, and intelligent inbox management.",
    },
    {
      href: `${localePrefix}/products/swiss-gpt/`,
      eyebrow: "GPT",
      title: "Swiss GPT",
      description:
        locale === "fr"
          ? "Plateforme GPT d'entreprise hébergée en Suisse avec souveraineté complète des données. Accédez aux derniers modèles IA en toute conformité."
        : locale === "de"
          ? "In der Schweiz gehostete Unternehmens-GPT-Plattform mit vollständiger Datensouveränität. Zugriff auf die neuesten KI-Modelle in voller Compliance."
        : locale === "es"
          ? "Plataforma GPT empresarial alojada en Suiza con soberanía completa de datos. Acceda a los últimos modelos de IA en total conformidad."
        : locale === "pt"
          ? "Plataforma GPT empresarial hospedada na Suíça com soberania completa de dados. Acesse os modelos de IA mais recentes em total conformidade."
        : "Enterprise GPT platform hosted in Switzerland with complete data sovereignty. Access the latest AI models in full compliance.",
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
