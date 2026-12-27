import QuoteWorkflow from "@/src/components/site/quote-workflow";
import { SITE_LOGO } from "@/src/lib/site-logo";
import { Metadata } from "next";
import Link from "next/link";
import ServicePillarCard from "@/src/components/ui/service-pillar-card";
import ServiceTypicalSituations from "@/src/components/ui/service-typical-situations";
import { getTranslations, getTranslationsRecord, type Locale } from "@/src/lib/i18n";
import { getCspNonce } from "@/src/lib/csp";
import { generateMetadataForPage } from "@/src/lib/metadata";
import StructuredData from "@/src/components/seo/StructuredData";
import PageFaq, { faqEntries } from "@/src/components/seo/PageFaq";
import {
  buildBreadcrumbList,
  buildServiceSchema,
  buildOrganizationSchema,
  areaServedNames,
} from "@/src/lib/structuredData";
import { localizePath } from "@/src/lib/paths";
import ResponsiveImage from "@/src/components/media/ResponsiveImage";
import HeroWithDemo from "@/src/components/demo/HeroWithDemo";
import { ConsultingDemo } from "@/src/components/demo/scenes";
import { DEMO_KEYS, demoLabels } from "@/src/components/demo/keys";
import PageHero from "@/src/components/site/page-hero";
import Reveal from "@/src/components/motion/reveal";
import ContactCta, { OfferNote } from "@/src/components/site/contact-cta";

export const runtime = "nodejs";
export const revalidate = false;

export async function generateMetadata(
  props: { params: Promise<{ locale: string }> }
): Promise<Metadata> {
  const { locale } = await props.params;
  return await generateMetadataForPage(locale as Locale, "/services/ai-consulting");
}

const AIConsultingPage = async (props: { params: Promise<{ locale: string }> }) => {
  const params = await props.params;
  const nonce = await getCspNonce();
  const faq = (getTranslationsRecord((params.locale as Locale), "ai-consulting").Faq ?? {}) as { Title?: string; Items?: unknown };
  const baseUrl = "https://houle.ai";
  const localePrefix = `/${params.locale}`;
  const tService = await getTranslations(params.locale as Locale, "ai-consulting");
  const tc = await getTranslations(params.locale as Locale, "commercial");

  const servicesLabel =
    params.locale === "fr" ? "Services"
    : params.locale === "de" ? "Dienstleistungen"
    : params.locale === "es" ? "Servicios"
    : params.locale === "pt" ? "Serviços"
    : "Services";

  const ctaTitle =
    params.locale === "fr" ? "Discutons de votre projet"
    : params.locale === "de" ? "Lassen Sie uns über Ihr Projekt sprechen"
    : params.locale === "es" ? "Hablemos de su proyecto"
    : params.locale === "pt" ? "Vamos falar sobre seu projeto"
    : "Let's discuss your project";

  const ctaBtn = tService("CTA.Button") as string;
  const locale = params.locale as Locale;
  const links = {
    fr: ["Exemple en service", "Méthode", "Pilote", "Hébergement", "Autres exemples"],
    en: ["Live project", "Method", "Pilot", "Hosting", "More examples"],
    de: ["Praxisbeispiel", "Vorgehen", "Pilotprojekt", "Hosting", "Weitere Beispiele"],
    es: ["Proyecto en uso", "Método", "Piloto", "Alojamiento", "Más ejemplos"],
    pt: ["Projeto em uso", "Método", "Piloto", "Alojamento", "Mais exemplos"],
  }[locale];
  type Case = { Title: string; Summary: string; Slug?: string };
  const cases = tService("Presentation.UseCases.Cases") as Case[];
  const renderCase = (item: Case) => (
    <div key={item.Title} className="border-t py-4">
      <h3 className="font-semibold text-foreground">
        {item.Slug ? (
          <Link href={`${localePrefix}/ressources/articles/${item.Slug}/`} prefetch={false}
            className="text-brand-hover underline underline-offset-4 dark:text-brand">
            {item.Title}
          </Link>
        ) : item.Title}
      </h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.Summary}</p>
    </div>
  );

  const breadcrumbJsonLd = buildBreadcrumbList([
    { name: servicesLabel, item: `${baseUrl}${localePrefix}/services/` },
    {
      name: (tService("Hero.Title") as string) || "AI consulting",
      item: `${baseUrl}/${params.locale}${localizePath("/services/ai-consulting/", params.locale as Locale)}/`,
    },
  ]);

  const serviceJsonLd = buildServiceSchema({
    name: (tService("Hero.Title") as string) || "AI consulting",
    description: (tService("Hero.Description") as string) || "Transform your business with AI solutions.",
    serviceType: "Consulting",
    url: `${baseUrl}/${params.locale}${localizePath("/services/ai-consulting/", params.locale as Locale)}/`,
    areaServed: areaServedNames(),
    provider: { name: "houle.ai", url: baseUrl, logo: SITE_LOGO.url },
  });

  return (
    <div>
      <StructuredData
        nonce={nonce}
        data={[breadcrumbJsonLd, serviceJsonLd, buildOrganizationSchema()]}
      />

      {/* Hero */}
      <div className="abstract-background">
        <HeroWithDemo
          hero={
          <PageHero
            eyebrow={servicesLabel}
            title={(tService("Hero.Title") as string) || "AI consulting"}
            description={(tService("Hero.Description") as string) || ""}
          >
            <div className="mb-8 flex flex-col items-start gap-4">
              <ContactCta locale={params.locale} cta="service_hero_contact_ai" intent="ai-consulting">
                {ctaBtn}
              </ContactCta>
              <OfferNote basis={tc("Offer.QuoteBasis") as string} next={tc("Offer.NextStep") as string} />
            </div>
            <nav aria-label={tService("Hero.Title")} className="flex flex-wrap gap-x-5 text-sm">
              {["quote-workflow", "method", "pilot", "hosting", "examples"].map((id, i) => (
                <a key={id} href={`#${id}`} className="py-2 text-brand-hover underline underline-offset-4 dark:text-brand">{links[i]}</a>
              ))}
            </nav>
          </PageHero>
          }
          demo={<ConsultingDemo labels={demoLabels((k) => (tService(k) as string) || "", DEMO_KEYS.consulting)} />}
        />
      </div>

      {/* Content */}
      <div className="mx-auto max-w-[1200px] px-5 pb-20 sm:px-8">

        <div className="mb-12 grid items-center gap-8 lg:grid-cols-2">
          <QuoteWorkflow locale={locale} />
          <div>
            <p className="mb-5 leading-7 text-foreground-secondary">{tService("Presentation.Intro")}</p>
            <details className="border-y py-3">
              <summary className="cursor-pointer font-semibold">{tService("Presentation.Why.Title")}</summary>
              <p className="mt-3 text-sm leading-6">{tService("Presentation.Why.Text")}</p>
            </details>
            <details className="border-b py-3">
              <summary className="cursor-pointer font-semibold">{tService("Presentation.Services.Title")}</summary>
              {["Automation", "Analytics", "Chatbots", "Custom"].map((key) => (
                <div key={key} className="mt-4 text-sm leading-6">
                  <h3 className="font-semibold">{tService(`Presentation.Services.${key}.Title`)}</h3>
                  <p>{tService(`Presentation.Services.${key}.Text`)}</p>
                </div>
              ))}
            </details>
          </div>
        </div>

        {/* Approach */}
        <Reveal>
          <section id="method" className="mb-8">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground mb-4">
              {tService("Presentation.Approach.Title") as string}
            </h2>
            <p className="max-w-3xl text-sm leading-7 text-foreground-secondary">
              {tService("Presentation.Approach.Text") as string}
            </p>
            {(() => {
              const steps = tService("Presentation.Approach.Steps");
              if (!Array.isArray(steps) || steps.length === 0) return null;
              return (
                <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {steps.map((step: any, index: number) => (
                    <li key={index} className="border-l-2 border-brand/30 pl-5">
                      <h3 className="font-semibold text-foreground">
                        {index + 1}. {step.Title}
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">{step.Text}</p>
                    </li>
                  ))}
                </ol>
              );
            })()}
          </section>
        </Reveal>

        {/* After the pilot explanation: next step for a measured pilot */}
        <Reveal>
          <section id="pilot" className="mb-12">
            <h2 className="text-2xl font-semibold tracking-tight">{tService("Presentation.Benefits.Title")}</h2>
            <dl className="my-5 divide-y border-y">
              {(tService("Presentation.Benefits.Items") as { Title: string; Desc: string }[]).map((item) => (
                <div key={item.Title} className="grid gap-1 py-3 text-sm leading-6 sm:grid-cols-[1fr_3fr] sm:gap-5">
                  <dt className="font-medium">{item.Title}</dt>
                  <dd className="text-foreground-secondary">{item.Desc}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-col items-start gap-4 rounded-2xl border border-brand/15 bg-brand-soft px-6 py-8 lg:flex-row lg:items-center lg:justify-between sm:px-8">
              <div className="max-w-[60ch]">
                <h2 className="text-lg font-semibold text-foreground">{tc("Offer.PilotTitle") as string}</h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{tc("Offer.PilotText") as string}</p>
              </div>
              <ContactCta locale={params.locale} cta="service_after_pilot_contact_ai" intent="ai-pilot" className="shrink-0">
                {tc("Offer.PilotButton") as string}
              </ContactCta>
            </div>
          </section>
        </Reveal>

        <section id="hosting" className="mb-10 grid items-start gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{tService("Presentation.ModelsHosting.Title")}</h2>
            <p className="my-4 text-sm leading-6">{tService("Presentation.ModelsHosting.Choice.Text")}</p>
            {["Swiss", "OpenSource", "Proprietary", "Limits"].map((key) => (
              <details key={key} className="border-t py-3">
                <summary className="cursor-pointer font-medium">{tService(`Presentation.ModelsHosting.${key}.Title`)}</summary>
                <p className="mt-2 text-sm leading-6">{tService(`Presentation.ModelsHosting.${key}.Text`)}</p>
              </details>
            ))}
            <details className="border-y py-3">
              <summary className="cursor-pointer font-medium">{tService("Presentation.Technologies.Title")}</summary>
              <p className="mt-2 text-sm leading-6">{tService("Presentation.Technologies.Text")}</p>
            </details>
          </div>
          <div>
            <div className="relative aspect-[16/7] max-w-4xl overflow-hidden rounded-2xl shadow-xl">
              <ResponsiveImage
                mobileSrc="/assets/hero/services/ai-consulting-hero-mobile.avif"
                desktopSrc="/assets/hero/services/ai-consulting-hero.avif"
                alt=""
                width={1600}
                height={700}
                className="object-cover w-full h-full"
                loading="eager"
                sizes="(max-width: 768px) 100vw, 800px"
              />
            </div>
          </div>
        </section>

        <section id="examples" className="mb-10">
          <h2 className="text-2xl font-semibold tracking-tight">{tService("Presentation.UseCases.Title")}</h2>
          <p className="my-4 text-sm leading-6">{tService("Presentation.UseCases.Intro")}</p>
          <div className="grid gap-x-6 lg:grid-cols-3">{cases.slice(0, 3).map(renderCase)}</div>
          <details className="border-y">
            <summary className="cursor-pointer py-4 font-semibold">{links[4]}</summary>
            <div className="mb-6 grid gap-x-6 sm:grid-cols-2">{cases.slice(3).map(renderCase)}</div>
            <ServiceTypicalSituations locale={locale} ns="ai-consulting" />
          </details>
          <ServicePillarCard locale={locale} servicePath="/services/ai-consulting" ns="ai-consulting" className="mt-6" />
        </section>

        {/* CTA */}
        <Reveal>
          <div className="rounded-2xl border border-brand/15 bg-brand-soft px-8 py-10 text-center sm:px-12">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">{ctaTitle}</h2>
            <p className="mx-auto mt-3 max-w-[48ch] text-sm leading-7 text-foreground-secondary">{tc("Offer.NextStep")}</p>
            <div className="mt-8 flex justify-center">
              <ContactCta locale={params.locale} cta="service_bottom_contact_ai" intent="ai-consulting">
                {ctaBtn}
              </ContactCta>
            </div>
          </div>
        </Reveal>
      </div>
      <PageFaq nonce={nonce} title={faq.Title || "FAQ"} items={faqEntries(faq.Items)} />
    </div>
  );
};

export default AIConsultingPage;
