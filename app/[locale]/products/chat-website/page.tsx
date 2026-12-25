import { Metadata } from "next";
import { getTranslations, type Locale } from "@/src/lib/i18n";
import { getCspNonce } from "@/src/lib/csp";
import { generateMetadataForPage } from "@/src/lib/metadata";
import StructuredData from "@/src/components/seo/StructuredData";
import {
  buildBreadcrumbList,
  buildOrganizationSchema,
  buildChatWebsiteServiceSchema,
} from "@/src/lib/structuredData";
import { chatTierViews, fillCommercial, formatChf, withChatConditions } from "@/src/data/commercial-facts";
import PageHero from "@/src/components/site/page-hero";
import SectionHeading from "@/src/components/site/section-heading";
import Reveal from "@/src/components/motion/reveal";
import ChatSiteDemo, { type ChatSiteDemoLabels } from "@/src/components/ChatSiteDemo";
import HeroWithDemo from "@/src/components/demo/HeroWithDemo";
import { DEMO_KEYS, demoLabels } from "@/src/components/demo/keys";
import ContactCta, { OfferNote } from "@/src/components/site/contact-cta";
import PageFaq from "@/src/components/seo/PageFaq";

export const runtime = "nodejs";
export const revalidate = false;

const baseUrl = "https://houle.ai";
const PAGE_PATH = "/products/chat-website";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await props.params;
  return await generateMetadataForPage(locale as Locale, PAGE_PATH);
}

const HOW_STEPS = ["Ask", "Clarify", "Check", "Publish"] as const;
const ASSISTANT_RULES = ["Design", "Readability", "Seo", "Limits"] as const;
const INCLUDED = ["Fast", "Swiss", "Languages", "Seo", "Ownership"] as const;
const FAQ_KEYS = ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"] as const;
const ARK_URL = "https://ark-fid.ch";

const ChatWebsitePage = async (props: { params: Promise<{ locale: string }> }) => {
  const params = await props.params;
  const activeLocale = params.locale as Locale;
  const nonce = await getCspNonce();
  const localePrefix = `/${params.locale}`;
  const t = await getTranslations(activeLocale, "chat-website");
  // Amounts come from src/data/commercial-facts.ts through {chat.*} tokens.
  const s = (key: string) => fillCommercial((t(key) as string) || "");
  const tiers = chatTierViews(s);
  const tc = await getTranslations(activeLocale, "commercial");
  const c = (key: string) => fillCommercial((tc(key) as string) || "");

  const pageUrl = `${baseUrl}${localePrefix}${PAGE_PATH}/`;
  const name = s("Name") || "Chat-managed website";

  const faqEntries = FAQ_KEYS.map((key) => ({
    question: s(`Faq.${key}.Question`),
    answer: s(`Faq.${key}.Answer`),
  }));

  const breadcrumbJsonLd = buildBreadcrumbList([
    { name: s("Breadcrumb") || "Products", item: `${baseUrl}${localePrefix}/products/` },
    { name, item: pageUrl },
  ]);

  // Service markup with the published prices and the alternative payment
  // arrangement, from the commercial-facts registry. Product markup is
  // deliberately not used on product pages (see scripts/structured-data.test.js).
  const serviceJsonLd = buildChatWebsiteServiceSchema({
    name,
    description: s("Hero.Description"),
    url: pageUrl,
    tiers,
    conditions: withChatConditions("", s("Pricing.Subscription")).trim() || undefined,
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
          <PageHero eyebrow={s("Hero.Badge")} title={s("Hero.Title")} titleClassName="text-balance" description={s("Hero.Description")}>
            <div className="flex flex-col items-start gap-4">
              <ContactCta locale={params.locale} cta="product_hero_contact_chat_website" intent="chat-website">
                {s("CTA.Button")}
              </ContactCta>
              <OfferNote basis={withChatConditions(c("Offer.ChatPrice"), s("Pricing.Subscription"))} next={c("Offer.ChatNextStep")} />
            </div>
            <nav aria-label={s("Name")} className="mt-3 flex flex-wrap gap-x-5 text-sm font-medium text-brand-hover dark:text-brand">
              <a className="py-3 underline underline-offset-4" href="#pricing">{s("Pricing.Title")}</a>
              <a className="py-3 underline underline-offset-4" href="#how">{s("How.Eyebrow")}</a>
              <a className="py-3 underline underline-offset-4" href="#included">{s("Included.Title")}</a>
            </nav>
          </PageHero>
          }
          demo={<ChatSiteDemo labels={demoLabels(s, DEMO_KEYS.chat) as ChatSiteDemoLabels} />}
        />
      </div>

      {/* Answer-first paragraph */}
      <section className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8">
        <Reveal>
          <p className="max-w-[70ch] text-lg leading-8 text-foreground-secondary">{s("Answer")}</p>
        </Reveal>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-[1200px] px-5 pb-12 sm:px-8">
        <Reveal>
          <SectionHeading
            title={s("Pricing.Title")}
            description={withChatConditions(s("Pricing.Description"), s("Pricing.Subscription"))}
            align="center"
            className="mb-6"
          />
          <div className="divide-y border-y">
            {tiers.map((tier) => (
              <div
                key={tier.key}
                className={`grid items-start gap-x-6 gap-y-2 px-4 py-5 sm:grid-cols-[1fr_1.5fr] lg:grid-cols-[1fr_1.5fr_2fr] ${
                  tier.recommended ? "bg-brand-soft" : ""
                }`}
              >
                <div>
                  <h3 className="text-xl font-semibold">{tier.name}</h3>
                  {tier.recommended && <p className="text-sm font-medium text-brand-hover dark:text-brand">{s("Pricing.Recommended")}</p>}
                </div>
                <div className="text-sm leading-6">
                  <p className="font-semibold text-brand-hover dark:text-brand">
                    {tier.setup.replace(formatChf(tier.tier.setupChf), "").trim()}
                    <span className="block whitespace-nowrap text-xl">{formatChf(tier.tier.setupChf)}</span>
                  </p>
                  <p>{tier.monthly}</p>
                  {tier.alternative && <p className="mt-2 text-foreground-secondary">{tier.alternative}</p>}
                </div>
                <p className="text-sm leading-6 text-foreground-secondary sm:col-span-2 lg:col-span-1">{tier.includes}</p>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-8 max-w-[760px] rounded-2xl border border-brand/15 bg-brand-soft px-6 py-5 text-center">
            <p className="text-sm font-medium leading-7 text-foreground">
              {s("Pricing.Ark.Before")}
              <a
                href={ARK_URL}
                className="font-semibold text-brand-hover underline underline-offset-4 dark:text-brand"
              >
                {s("Pricing.Ark.Link")}
              </a>
              {s("Pricing.Ark.After")}
            </p>
          </div>

          <div className="mx-auto mt-8 max-w-[760px] space-y-3 text-center text-sm leading-7 text-muted-foreground">
            <p>{s("Pricing.MonthlyIncludes")}</p>
            <p className="font-medium text-foreground-secondary">{s("Pricing.Preview")}</p>
            <p>
              <span className="font-medium text-foreground-secondary">{s("Pricing.Options.Title")}. </span>
              {s("Pricing.Options.Text")}
            </p>
          </div>
          {/* Next step right under the prices, before the FAQ. */}
          <div className="mt-8 flex justify-center">
            <ContactCta locale={params.locale} cta="product_pricing_contact_chat_website" intent="chat-website">
              {s("CTA.Button")}
            </ContactCta>
          </div>
        </Reveal>
      </section>

      {/* How it works */}
      <section id="how" className="bg-surface-tint/40 px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-[1200px]">
          <Reveal>
            <SectionHeading
              eyebrow={s("How.Eyebrow")}
              title={s("How.Title")}
              description={s("How.Description")}
              align="center"
              className="mb-12"
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {HOW_STEPS.map((key, index) => (
                <div key={key} className="rounded-2xl border bg-background p-6 shadow-sm">
                  <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-hover dark:text-brand">
                    {index + 1}
                  </div>
                  <h3 className="font-semibold text-foreground">{s(`How.${key}.Title`)}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{s(`How.${key}.Description`)}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Assistant rules */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8">
        <Reveal>
          <SectionHeading
            title={s("Assistant.Title")}
            description={s("Assistant.Description")}
            align="center"
            className="mb-12"
          />
          <div className="grid gap-5 sm:grid-cols-2">
            {ASSISTANT_RULES.map((key) => (
              <div key={key} className="rounded-2xl border bg-card p-6 shadow-sm">
                <h3 className="font-semibold text-foreground">{s(`Assistant.${key}.Title`)}</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{s(`Assistant.${key}.Description`)}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* What is included + audience */}
      <section id="included" className="bg-surface-tint/40 px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-[1200px]">
          <Reveal>
            <SectionHeading
              title={s("Included.Title")}
              description={s("Included.Description")}
              align="center"
              className="mb-12"
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {INCLUDED.map((key) => (
                <div key={key} className="rounded-2xl border bg-background p-6 shadow-sm">
                  <h3 className="font-semibold text-foreground">{s(`Included.${key}.Title`)}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{s(`Included.${key}.Description`)}</p>
                </div>
              ))}
              <div className="rounded-2xl border border-brand/15 bg-brand-soft p-6">
                <h3 className="font-semibold text-foreground">{s("Audience.Title")}</h3>
                <p className="mt-2 text-sm leading-7 text-foreground-secondary">{s("Audience.Description")}</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <PageFaq nonce={nonce} title={s("Faq.Title")} items={faqEntries} />

      {/* CTA */}
      <section className="mx-auto max-w-[1200px] px-5 pb-20 pt-16 sm:px-8">
        <Reveal>
          <div className="rounded-2xl border border-brand/15 bg-brand-soft px-8 py-12 text-center sm:px-12">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">{s("CTA.Title")}</h2>
            <p className="mx-auto mt-4 max-w-[48ch] text-base text-foreground-secondary">{s("CTA.Description")}</p>
            <div className="mt-8 flex justify-center">
              <ContactCta locale={params.locale} cta="product_bottom_contact_chat_website" intent="chat-website">
                {s("CTA.Button")}
              </ContactCta>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
};

export default ChatWebsitePage;
