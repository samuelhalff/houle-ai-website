import QuoteWorkflow from "@/src/components/site/quote-workflow";
import { Metadata } from "next";
import Link from "next/link";
import { getTranslations, getTranslationsRecord, type Locale } from "@/src/lib/i18n";
import { getCspNonce } from "@/src/lib/csp";
import { generateMetadataForPage } from "@/src/lib/metadata";
import StructuredData from "@/src/components/seo/StructuredData";
import PageFaq, { faqEntries } from "@/src/components/seo/PageFaq";
import {
  buildBreadcrumbList,
  buildOrganizationSchema,
} from "@/src/lib/structuredData";
import HeroWithDemo from "@/src/components/demo/HeroWithDemo";
import { AgentsDemo } from "@/src/components/demo/scenes";
import { DEMO_KEYS, demoLabels } from "@/src/components/demo/keys";
import PageHero from "@/src/components/site/page-hero";
import SectionHeading from "@/src/components/site/section-heading";
import Reveal from "@/src/components/motion/reveal";
import ContactCta, { OfferNote } from "@/src/components/site/contact-cta";

export const runtime = "nodejs";
export const revalidate = false;

const baseUrl = "https://houle.ai";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await props.params;
  return await generateMetadataForPage(locale as Locale, "/products/ai-agents");
}

import agentUseCaseGroups from "@/src/data/agent-use-case-groups.json";

type Solution = {
  product: string;
  hero: { badge: string; title: string; description: string };
};

const AIAgentsPage = async (props: { params: Promise<{ locale: string }> }) => {
  const params = await props.params;
  const activeLocale = params.locale as Locale;
  const nonce = await getCspNonce();
  const faq = (getTranslationsRecord(activeLocale, "ai-agents").Faq ?? {}) as { Title?: string; Items?: unknown };
  const localePrefix = `/${params.locale}`;
  const t = await getTranslations(activeLocale, "ai-agents");
  const tc = await getTranslations(activeLocale, "commercial");

  const productsLabel =
    params.locale === "fr" ? "Produits"
    : params.locale === "de" ? "Produkte"
    : params.locale === "es" ? "Productos"
    : params.locale === "pt" ? "Produtos"
    : "Products";

  const ctaBtn = tc("Offer.Button") as string;

  // Use-case grid: pull ai-agents solutions from the solutions namespace.
  const solutions = getTranslationsRecord(activeLocale, "solutions") as Record<
    string,
    Solution
  >;
  const agentSolutions = Object.entries(solutions).filter(
    ([, s]) => s && typeof s === "object" && s.hero && s.product === "ai-agents",
  );
  // Grouped by business problem instead of one long run of cards. A solution
  // missing from the mapping still renders, in the last group.
  const bySlug = new Map(agentSolutions);
  const mapped = new Set(agentUseCaseGroups.groups.flatMap((g) => g.slugs));
  const agentGroups = agentUseCaseGroups.groups
    .map((group, index, all) => ({
      id: group.id,
      label: t(`UseCases.Groups.${group.id}`) as string,
      items: [
        ...group.slugs,
        ...(index === all.length - 1
          ? agentSolutions.map(([slug]) => slug).filter((slug) => !mapped.has(slug))
          : []),
      ]
        .filter((slug) => bySlug.has(slug))
        .map((slug) => [slug, bySlug.get(slug)!] as const),
    }))
    .filter((group) => group.items.length > 0);

  const breadcrumbJsonLd = buildBreadcrumbList([
    { name: productsLabel, item: `${baseUrl}${localePrefix}/products/` },
    { name: (t("Hero.Title") as string) || "AI Agents", item: `${baseUrl}${localePrefix}/products/ai-agents/` },
  ]);

  return (
    <div>
      <StructuredData
        nonce={nonce}
        data={[
          breadcrumbJsonLd,
          buildOrganizationSchema(),
        ]}
      />

      {/* Hero */}
      <div className="abstract-background">
        <HeroWithDemo
          hero={
          <PageHero
            eyebrow={t("Hero.Badge") as string}
            title={(t("Hero.Title") as string) || "Swiss-Hosted AI Agents"}
            description={(t("Hero.Description") as string) || ""}
          >
            <div className="flex flex-col items-start gap-4">
              <ContactCta locale={params.locale} cta="product_hero_contact_ai_agents" intent="ai-agents">
                {tc("Offer.Button") as string}
              </ContactCta>
              <OfferNote basis={tc("Offer.QuoteBasis") as string} next={tc("Offer.NextStep") as string} />
            </div>
            <nav aria-label={t("Hero.Title") as string} className="mt-3 flex flex-wrap gap-x-5 text-sm text-brand-hover dark:text-brand">
              <a href="#quote-workflow" className="py-3 underline underline-offset-4">{t("How.Title") as string}</a>
              <a href="#use-cases" className="py-3 underline underline-offset-4">{t("UseCases.Title") as string}</a>
            </nav>
          </PageHero>
          }
          demo={<AgentsDemo labels={demoLabels((k) => (t(k) as string) || "", DEMO_KEYS.agents)} />}
        />
      </div>

      <div className="mx-auto max-w-3xl px-5 pt-6 sm:px-8">
        <QuoteWorkflow locale={activeLocale} showLink={false} />
        <div className="mt-5">
          <ContactCta locale={activeLocale} cta="product_quote_contact_ai_agents" intent="ai-agents" variant="secondary">
            {tc("Offer.Button") as string}
          </ContactCta>
        </div>
      </div>

      {/* Answer-first paragraph */}
      <section className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8">
        <Reveal>
          <p className="max-w-[70ch] text-lg leading-8 text-foreground-secondary">
            {t("Answer") as string}
          </p>
        </Reveal>
      </section>

      {/* How AI agents work */}
      <section className="bg-surface-tint/40 px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-[1200px]">
          <Reveal>
            <SectionHeading
              eyebrow={tc("Intents.ai-agents") as string}
              title={(t("How.Title") as string) || "How AI agents work"}
              description={(t("How.Description") as string) || ""}
              align="center"
              className="mb-12"
            />
            <ol className="mx-auto max-w-4xl divide-y border-y">
              {["Perceive", "Reason", "Act", "Review"].map((key, index) => (
                <li key={key} className="grid grid-cols-[2rem_1fr] gap-x-3 gap-y-1 py-5 md:grid-cols-[2rem_12rem_1fr]">
                  <span aria-hidden="true" className="font-mono text-brand-hover dark:text-brand">0{index + 1}</span>
                  <h3 className="font-semibold">{t(`How.${key}.Title`) as string}</h3>
                  <p className="col-start-2 text-sm leading-6 text-foreground-secondary md:col-start-3">
                    {t(`How.${key}.Description`) as string}
                  </p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      {/* Capabilities / Features */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8">
        <Reveal>
          <SectionHeading
            title={(t("Features.Title") as string) || "What our AI agents can do"}
            align="center"
            className="mb-12"
          />
          <div className="grid gap-5 sm:grid-cols-2">
            {["Tools", "Grounding", "Governance", "Integration"].map((key) => (
              <div key={key} className="rounded-2xl border bg-card p-6 shadow-sm">
                <h3 className="font-semibold text-foreground">
                  {t(`Features.${key}.Title`) as string}
                </h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">
                  {t(`Features.${key}.Description`) as string}
                </p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Use-case grid */}
      <section id="use-cases" className="bg-surface-tint/40 px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-[1200px]">
          <Reveal>
            <SectionHeading
              eyebrow={t("UseCases.Eyebrow") as string}
              title={(t("UseCases.Title") as string) || "AI agent use cases"}
              description={(t("UseCases.Description") as string) || ""}
              align="center"
              className="mb-12"
            />
            <div className="grid gap-x-10 gap-y-12 md:grid-cols-2">
              {agentGroups.map((group) => (
                <section key={group.id} aria-labelledby={`agent-group-${group.id}`}>
                  <h3
                    id={`agent-group-${group.id}`}
                    className="border-b border-border pb-3 text-lg font-semibold tracking-tight text-foreground"
                  >
                    {group.label}
                  </h3>
                  <ul className="divide-y divide-border">
                    {group.items.map(([slug, s]) => (
                      <li key={slug}>
                        <Link
                          href={`${localePrefix}/solutions/${slug}/`}
                          prefetch={false}
                          className="group block py-4"
                        >
                          <span className="font-medium text-foreground underline decoration-border underline-offset-4 group-hover:text-brand-hover group-hover:decoration-brand dark:group-hover:text-brand">
                            {s.hero.title}
                          </span>
                          <span className="mt-1 block text-sm leading-6 text-muted-foreground">
                            {s.hero.description}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <div className="mt-10 text-center">
              <Link
                href={`${localePrefix}/solutions/`}
                prefetch={false}
                className="text-sm font-medium text-brand-hover underline-offset-4 hover:underline dark:text-brand"
              >
                {t("UseCases.AllLink") as string}
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-[1200px] px-5 pb-20 pt-16 sm:px-8">
        <Reveal>
          <div className="rounded-2xl border border-brand/15 bg-brand-soft px-8 py-12 text-center sm:px-12">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              {(t("CTA.Title") as string) || "Put an AI agent to work"}
            </h2>
            <p className="mx-auto mt-4 max-w-[48ch] text-base text-foreground-secondary">
              {(t("CTA.Description") as string) || ""}
            </p>
            <div className="mt-8 flex justify-center">
              <ContactCta locale={params.locale} cta="product_bottom_contact_ai_agents" intent="ai-agents">
                {ctaBtn}
              </ContactCta>
            </div>
          </div>
        </Reveal>
      </section>
      <PageFaq nonce={nonce} title={faq.Title || "FAQ"} items={faqEntries(faq.Items)} />
    </div>
  );
};

export default AIAgentsPage;
