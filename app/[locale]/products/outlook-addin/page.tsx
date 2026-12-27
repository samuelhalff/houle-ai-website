import { Metadata } from "next";
import { getTranslations, getTranslationsRecord, type Locale } from "@/src/lib/i18n";
import { getCspNonce } from "@/src/lib/csp";
import { generateMetadataForPage } from "@/src/lib/metadata";
import StructuredData from "@/src/components/seo/StructuredData";
import PageFaq, { faqEntries } from "@/src/components/seo/PageFaq";
import { buildBreadcrumbList, buildOrganizationSchema } from "@/src/lib/structuredData";
import { localizePath } from "@/src/lib/paths";
import HeroWithDemo from "@/src/components/demo/HeroWithDemo";
import { OutlookDemo } from "@/src/components/demo/scenes";
import { DEMO_KEYS, demoLabels } from "@/src/components/demo/keys";
import PageHero from "@/src/components/site/page-hero";
import SectionHeading from "@/src/components/site/section-heading";
import Reveal from "@/src/components/motion/reveal";
import ContactCta, { OfferNote } from "@/src/components/site/contact-cta";

export const runtime = "nodejs";
export const revalidate = false;

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params;
  return await generateMetadataForPage(locale as Locale, "/products/outlook-addin");
}

const OutlookAddinPage = async (props: { params: Promise<{ locale: string }> }) => {
  const params = await props.params;
  const nonce = await getCspNonce();
  const faq = (getTranslationsRecord((params.locale as Locale), "outlook-addin").Faq ?? {}) as { Title?: string; Items?: unknown };
  const baseUrl = "https://houle.ai";
  const localePrefix = `/${params.locale}`;
  const t = await getTranslations(params.locale as Locale, "outlook-addin");
  const tc = await getTranslations(params.locale as Locale, "commercial");

  const productsLabel =
    params.locale === "fr" ? "Produits"
    : params.locale === "de" ? "Produkte"
    : params.locale === "es" ? "Productos"
    : params.locale === "pt" ? "Produtos"
    : "Products";

  const breadcrumbJsonLd = buildBreadcrumbList([
    { name: productsLabel, item: `${baseUrl}${localePrefix}/products/` },
    {
      name: (t("Hero.Title") as string) || "AI Assistant for Outlook",
      item: `${baseUrl}/${params.locale}${localizePath("/products/outlook-addin", params.locale as Locale)}/`,
    },
  ]);

  return (
    <div>
      <StructuredData
        nonce={nonce}
        data={[breadcrumbJsonLd,
          buildOrganizationSchema(),
        ]}
      />

      {/* Hero */}
      <div className="abstract-background">
        <HeroWithDemo
          hero={
          <PageHero
            eyebrow={productsLabel}
            title={(t("Hero.Title") as string) || "AI Assistant for Outlook"}
            description={(t("Hero.Description") as string) || ""}
          >
            <div className="flex flex-col items-start gap-4">
              <ContactCta locale={params.locale} cta="product_hero_contact_outlook_addin" intent="outlook-addin">
                {tc("Offer.Button") as string}
              </ContactCta>
              <OfferNote basis={tc("Offer.QuoteBasis") as string} next={tc("Offer.NextStep") as string} />
            </div>
          </PageHero>
          }
          demo={<OutlookDemo labels={demoLabels((k) => (t(k) as string) || "", DEMO_KEYS.outlook)} />}
        />
      </div>

      {/* Features */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Outlook"
            title={(t("Features.Title") as string) || "Features"}
            description={(t("Features.Description") as string) || ""}
            align="center"
            className="mb-12"
          />
          <div className="grid gap-5 sm:grid-cols-2">
            {["Chat", "Templates", "Summaries", "Actions"].map((key) => (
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

      {/* Benefits */}
      <section className="bg-surface-tint/40 px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-[1200px]">
          <Reveal>
            <SectionHeading
              title={(t("Benefits.Title") as string) || "Benefits"}
              align="center"
              className="mb-12"
            />
            <div className="grid gap-5 sm:grid-cols-2">
              {["Privacy", "Integration", "Customization", "Compliance"].map((key) => (
                <div key={key} className="rounded-2xl border bg-background p-6 shadow-sm">
                  <h3 className="font-semibold text-foreground">
                    {t(`Benefits.${key}.Title`) as string}
                  </h3>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">
                    {t(`Benefits.${key}.Description`) as string}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Use Cases */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8">
        <Reveal>
          <SectionHeading
            title={(t("UseCases.Title") as string) || "Use Cases"}
            description={(t("UseCases.Description") as string) || ""}
            align="center"
            className="mb-12"
          />
          <div className="grid gap-5 sm:grid-cols-3">
            {["Sales", "Support", "Management"].map((key) => (
              <div key={key} className="rounded-2xl border bg-card p-6 shadow-sm">
                <h3 className="font-semibold text-foreground">
                  {t(`UseCases.${key}.Title`) as string}
                </h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">
                  {t(`UseCases.${key}.Description`) as string}
                </p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-[1200px] px-5 pb-20 sm:px-8">
        <Reveal>
          <div className="rounded-2xl border border-brand/15 bg-brand-soft px-8 py-12 text-center sm:px-12">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              {(t("CTA.Title") as string) || "Get started"}
            </h2>
            <p className="mx-auto mt-4 max-w-[48ch] text-base text-foreground-secondary">
              {(t("CTA.Description") as string) || ""}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <ContactCta locale={params.locale} cta="product_bottom_contact_outlook_addin" intent="outlook-addin">
                {tc("Offer.Button") as string}
              </ContactCta>
            </div>
            <OfferNote className="mx-auto mt-6 text-center" basis={tc("Offer.QuoteBasis") as string} next={tc("Offer.NextStep") as string} />
          </div>
        </Reveal>
      </section>
      <PageFaq nonce={nonce} title={faq.Title || "FAQ"} items={faqEntries(faq.Items)} />
    </div>
  );
};

export default OutlookAddinPage;
