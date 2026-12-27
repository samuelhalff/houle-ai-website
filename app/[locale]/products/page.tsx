import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { getTranslations, type Locale } from "@/src/lib/i18n";
import { getCspNonce } from "@/src/lib/csp";
import { generateMetadataForPage } from "@/src/lib/metadata";
import StructuredData from "@/src/components/seo/StructuredData";
import { buildBreadcrumbList } from "@/src/lib/structuredData";
import PageHero from "@/src/components/site/page-hero";
import { fillCommercial, withChatConditions } from "@/src/data/commercial-facts";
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
  const commercialT = await getTranslations(l, "commercial");
  const websiteT = await getTranslations(l, "chat-website");
  const comparison = {
    fr: { task: "Votre besoin", product: "Produit", price: "Tarifs", action: "Découvrir", quote: "Sur devis", unsure: "Vous hésitez entre plusieurs solutions ?", consult: "Découvrir le conseil IA", taskById: { "ai-agents": "Automatiser un processus", "word-addin": "Préparer des documents", "outlook-addin": "Traiter les e-mails", "swiss-gpt": "Consulter les connaissances internes", "chat-website": "Mettre à jour un site web" } },
    en: { task: "Your task", product: "Product", price: "Pricing", action: "Explore", quote: "By quotation", unsure: "Need help choosing a solution?", consult: "Explore AI consulting", taskById: { "ai-agents": "Automate a workflow", "word-addin": "Prepare documents", "outlook-addin": "Handle email", "swiss-gpt": "Find internal knowledge", "chat-website": "Update a website" } },
    de: { task: "Ihre Aufgabe", product: "Produkt", price: "Preise", action: "Entdecken", quote: "Auf Anfrage", unsure: "Sind Sie bei der Wahl einer Lösung unsicher?", consult: "KI-Beratung entdecken", taskById: { "ai-agents": "Einen Prozess automatisieren", "word-addin": "Dokumente vorbereiten", "outlook-addin": "E-Mails bearbeiten", "swiss-gpt": "Internes Wissen finden", "chat-website": "Eine Website aktualisieren" } },
    es: { task: "Su necesidad", product: "Producto", price: "Precios", action: "Descubrir", quote: "Bajo presupuesto", unsure: "¿Necesita ayuda para elegir una solución?", consult: "Descubrir la consultoría IA", taskById: { "ai-agents": "Automatizar un proceso", "word-addin": "Preparar documentos", "outlook-addin": "Gestionar correos electrónicos", "swiss-gpt": "Consultar información interna", "chat-website": "Actualizar un sitio web" } },
    pt: { task: "A sua necessidade", product: "Produto", price: "Preços", action: "Descobrir", quote: "Sob orçamento", unsure: "Precisa de ajuda para escolher uma solução?", consult: "Descobrir a consultoria IA", taskById: { "ai-agents": "Automatizar um processo", "word-addin": "Preparar documentos", "outlook-addin": "Tratar e-mails", "swiss-gpt": "Consultar informação interna", "chat-website": "Atualizar um site" } },
  } as const;
  const labels = comparison[l] ?? comparison.en;
  const quoteExplanation = {
    fr: "Pour les produits indiqués sur devis, nous fixons avec vous le périmètre et le prix avant tout engagement. Le tarif publié du site web géré par chat est détaillé ci-dessus.",
    en: "For products marked by quotation, we agree the scope and price with you before any commitment. The published chat-managed website price is shown above.",
    de: "Für Produkte auf Anfrage vereinbaren wir Leistungsumfang und Preis vor jeder Verpflichtung. Der veröffentlichte Preis der Website mit Chat-Pflege steht oben.",
    es: "Para los productos bajo presupuesto, acordamos el alcance y el precio antes de cualquier compromiso. El precio publicado del sitio gestionado por chat figura arriba.",
    pt: "Para os produtos sob orçamento, acordamos o âmbito e o preço antes de qualquer compromisso. O preço publicado do site gerido por chat aparece acima.",
  } as const;
  const tasks: Readonly<Record<string, string>> = labels.taskById;
  const products = PRODUCTS.map((entry) => {
    const href = `${localePrefix}${entry.path}`;
    const card = cards.find((c) => c.href === href);
    return {
      href,
      task: tasks[entry.id] ?? entry.title[l],
      title: entry.title[l],
      description: card?.description ?? entry.description[l],
      price: entry.id === "chat-website" ? withChatConditions(fillCommercial(commercialT("Offer.ChatPrice") as string), fillCommercial(websiteT("Pricing.Subscription") as string)) : labels.quote,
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
        <div className="pb-16 sm:pb-20">
          <div className="overflow-hidden rounded-2xl border border-border">
            <div aria-hidden="true" className="hidden gap-5 border-b border-border bg-surface-tint/50 px-6 py-3 text-xs font-semibold text-muted-foreground lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.65fr)_minmax(0,1.15fr)]">
              <span>{labels.task}</span>
              <span>{labels.product}</span>
              <span>{labels.price}</span>
            </div>
            <ul data-products-comparison className="divide-y divide-border">
              {products.map((product) => (
                <li key={product.href}>
                  <Link
                    href={product.href}
                    prefetch={false}
                    className="group grid min-w-0 gap-4 bg-background px-5 py-5 transition-colors hover:bg-surface-tint/40 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.65fr)_minmax(0,1.15fr)] lg:items-start lg:gap-5 lg:py-6"
                  >
                    <p className="text-sm font-semibold leading-6 text-brand-hover dark:text-brand lg:text-base">
                      {product.task}
                    </p>
                    <div className="min-w-0">
                      <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                        {product.title}
                      </h2>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">
                        {product.description}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground lg:sr-only">{labels.price}</p>
                      <p data-product-price className="mt-1 text-sm font-medium leading-6 text-foreground lg:mt-0">
                        {product.price}
                      </p>
                      <span className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-brand-hover underline underline-offset-4 dark:text-brand">
                        {labels.action} <span aria-hidden="true">→</span>
                        <span className="sr-only"> {product.title}</span>
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-4 max-w-[75ch] text-sm leading-6 text-muted-foreground">
            {quoteExplanation[l] ?? quoteExplanation.en}
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand/15 bg-brand-soft px-5 py-5 sm:px-6">
            <p className="font-semibold text-foreground">{labels.unsure}</p>
            <Link href={`${localePrefix}/services/ai-consulting/`} prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-brand/30 px-5 text-sm font-medium text-brand-hover underline underline-offset-4 dark:text-brand">
              {labels.consult} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
