import CopyCsv from "../components/CopyCsv";
import { articleGuide, guideLabels, GUIDE_SLUGS } from "@/src/lib/article-guides";
import { ogImageFor } from "@/src/lib/public-pages";
import { siteLogoImageObject } from "@/src/lib/site-logo";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import type { Options as MarkdownOptions } from "react-markdown";
import remarkGfm from "remark-gfm";
import { rehypeArticleA11y } from "@/src/lib/markdownA11y";
import ContactSection from "../components/ContactSection";
import { getPageMetadata } from "@/src/lib/metadata";
import { getTranslations, isValidLocale, type Locale } from "@/src/lib/i18n";
import { getCspNonce } from "@/src/lib/csp";
import {
  getArticle,
  getArticles,
  getRessources,
  getValidLocalesForSlug,
  isGenuineTranslation,
  type ResourceArticle,
  type RessourcesDictionary,
  type ArticleReference,
} from "@/src/lib/articles";
import RelatedArticles from "../components/RelatedArticles";
import ArticleContextualCTA from "@/src/components/ui/article-contextual-cta";
import { getCategoryService, splitArticleAtMidpoint } from "@/src/lib/articleCta";
import { stripLeadingTitleH1 } from "@/src/lib/articleHeading";
import PageFaq, { faqEntries } from "@/src/components/seo/PageFaq";
import { buildInternalUrl } from "@/src/lib/paths";
import { getWhatsAppLink } from "@/src/lib/whatsapp";
import Breadcrumbs from "@/src/components/navigation/Breadcrumbs";
import { estimateReadingTime } from "@/src/lib/readingTime";
import Defer from "@/src/components/Defer";
import { getResourceCategoryLabel } from "@/src/lib/resourceCategories";
import {
  ShareButtons,
  ReadingProgress,
  BackToTop,
} from "../components/ArticleClientWidgets";

type Params = { params: Promise<{ slug: string; locale: string }> };

export default async function ArticlePage(props: Params) {
  const params = await props.params;
  const nonce = await getCspNonce();
  const locale: Locale = isValidLocale(params.locale) ? params.locale : "fr";
  // Load the locale-specific translations on the server
  const ressources = await getRessources(locale);
  const tNav = await getTranslations(locale, "navbar");
  const frArticle = await getArticle("fr", params.slug);

  const localArticle = await getArticle(locale, params.slug);
  // If slug doesn't exist at all in this locale, return 404
  if (locale !== "fr" && !localArticle) return notFound();

  // Check if this is a duplicate/untranslated article (content identical to FR)
  // If so, return 404 to prevent soft 404 issues with Google
  if (locale !== "fr" && !isGenuineTranslation(localArticle, frArticle)) {
    // This is duplicate content - return 404 to avoid soft 404 reports
    return notFound();
  }
  const article = localArticle ?? frArticle;
  if (!article) return notFound();

  // Accessible names for task-list checkboxes, scrollable tables and code blocks.
  const articleBody = stripLeadingTitleH1(article.content ?? "", article.title);
  const guide = articleGuide(params.slug, articleBody, locale);
  const labels = guideLabels[locale];
  const rehypePlugins: MarkdownOptions["rehypePlugins"] = [
    [
      rehypeArticleA11y,
      {
        headings: guide?.headings,
        evaluation: params.slug === GUIDE_SLUGS.evaluation,
        tableLabel: ressources.TableRegion || "Table",
        codeLabel: ressources.CodeRegion || "Code",
        // Both article halves share one counter so region names stay unique.
        counter: { table: 0, code: 0 },
      },
    ],
  ];

  const references: ArticleReference[] = Array.isArray(article.references)
    ? article.references
    : [];

  const baseUrl = "https://houle.ai";
  const articleUrl = `${baseUrl}/${locale}/ressources/articles/${params.slug}/`;
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: (tNav("Home") as string) || "Home",
        item: `${baseUrl}/${locale}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: ressources.IntroTitle || "Resources",
        item: `${baseUrl}/${locale}/ressources/`,
      },
      // No "Articles" level: /ressources/articles/ is not a listed page, the hub is /ressources/.
      {
        "@type": "ListItem",
        position: 3,
        name: article.title,
        item: articleUrl,
      },
    ],
  } as const;
  const shareImage = await ogImageFor(locale, `/ressources/articles/${params.slug}`);
  const imageUrl = new URL(shareImage ?? `/assets/og/og-${locale}.webp`, baseUrl).href;
  const reading = estimateReadingTime(articleBody);
  const { first: articleFirstHalf, second: articleSecondHalf } =
    splitArticleAtMidpoint(articleBody);
  const categoryLabel = getResourceCategoryLabel(article.category, locale);
  const tags = Array.isArray(article.tags) ? article.tags : [];

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    author: {
      "@type": "Organization",
      "@id": `${baseUrl}/#organization`,
      name: "houle.ai",
    },
    datePublished: article.date,
    url: articleUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    inLanguage: locale,
    publisher: {
      "@type": "Organization",
      "@id": `${baseUrl}/#organization`,
      name: "houle.ai",
      logo: siteLogoImageObject(),
      url: baseUrl,
    },
    ...(article.updated ? { dateModified: article.updated } : {}),
    ...(reading ? { timeRequired: reading.timeRequiredISO } : {}),
    articleSection: categoryLabel,
    ...(tags.length ? { keywords: tags.join(", ") } : {}),
    image: {
      "@type": "ImageObject",
      url: imageUrl,
    },
    about: [
      {
        "@type": "Thing",
        name: categoryLabel,
      },
      ...tags.map((tag) => ({ "@type": "Thing", name: tag })),
    ],
  } as const;

  return (
    <div className="max-w-3xl mx-auto px-5 py-5 sm:px-6 sm:py-12">
      <Defer rootMargin="300px" idle={200}>
        <ReadingProgress targetSelector="#article-content" />
      </Defer>
      <Defer rootMargin="300px" idle={200}>
        <BackToTop locale={locale} />
      </Defer>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <Breadcrumbs
        className="mb-3"
        baseLabel={ressources.IntroShort || "Resources"}
        rootLabel={(tNav("Home") as string) || "Home"}
        segments={[
          {
            segment: "ressources",
            label: ressources.IntroShort || "Resources",
          },
          { segment: params.slug, label: article.title },
        ]}
        skipSegments={["articles"]}
        maxLabelChars={56}
        hideRootWhenDuplicate={false}
      />
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl mt-4 mb-3 text-balance">
        {article.title}
      </h1>
      {/* Feature image intentionally not displayed to keep layout compact */}
      <p className="site-hero-description text-base sm:text-lg mb-4 leading-7 text-foreground-secondary">{article.description}</p>

      {guide && (
        <nav aria-label={labels.contents} className="mb-3 border-l-2 border-brand pl-4 text-sm">
          <div className="flex flex-wrap items-center gap-x-5 font-medium text-brand-hover dark:text-brand">
            <a className="py-2 underline underline-offset-4" href="#template">{guide.label}</a>
            <a className="py-2 underline underline-offset-4" href="#checklist">{guide.checklist}</a>
            <a className="py-2 font-semibold underline underline-offset-4" download={guide.filename} href={guide.href}>
              {labels.download} ({guide.filename.endsWith(".csv") ? "CSV" : "TXT"})
            </a>
            {params.slug === GUIDE_SLUGS.evaluation && (
              <CopyCsv href={guide.href} copy={labels.copy} copied={labels.copied} error={labels.error} />
            )}
          </div>
          <details>
            <summary className="cursor-pointer py-2 font-medium">{labels.contents}</summary>
            <ol className="list-decimal space-y-2 pl-5">
              {guide.headings.map(({ id, title }) => (
                <li key={id}><a className="underline underline-offset-4" href={`#${id}`}>{title}</a></li>
              ))}
            </ol>
          </details>
        </nav>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm mb-4 text-muted-foreground border-b border-border pb-4">
        <p>
          {ressources.By} <span className="font-medium text-foreground">{article.author}</span>
        </p>
        <p>
          {ressources.Published}{" "}
          <time dateTime={article.date}>{formatDateDeterministic(article.date, locale)}</time>
        </p>
        {article.updated && article.updated !== article.date && (
          <p>
            {ressources.LastUpdated}{" "}
            <time dateTime={article.updated}>{formatDateDeterministic(article.updated, locale)}</time>
          </p>
        )}
        {reading && (
          <p>
            {ressources.ReadingTime}: {reading.minutes} {ressources.Minutes} (
            {reading.words} {ressources.Words as string})
          </p>
        )}
      </div>

      <article
        id="article-content"
        className="prose prose-lg dark:prose-invert max-w-none"
      >
        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={rehypePlugins}>
          {articleFirstHalf}
        </ReactMarkdown>

        {/* Mid-article contextual CTA: category-specific service link when one
            exists, otherwise the generic contact prompt. */}
        {articleSecondHalf &&
          (() => {
            type CtaCopy = { Title?: string; Description?: string; ServiceCTA?: string };
            const cta = (ressources.ContextualCTA ?? {}) as {
              Title?: string;
              Description?: string;
              PrimaryCTA?: string;
              Services?: Record<string, CtaCopy>;
            };
            const service = getCategoryService(article.category);
            const serviceCopy = service ? cta.Services?.[service] : undefined;
            const hasService = Boolean(serviceCopy?.ServiceCTA);
            return (
              <ArticleContextualCTA
                title={(hasService && serviceCopy?.Title) || cta.Title || ""}
                description={
                  (hasService && serviceCopy?.Description) || cta.Description || ""
                }
                primaryText={cta.PrimaryCTA || ""}
                primaryHref={buildInternalUrl("/contact", locale)}
                primaryCta="article_mid_contact"
                secondaryCta="article_mid_service"
                secondaryText={hasService ? serviceCopy?.ServiceCTA : undefined}
                secondaryHref={
                  hasService && service
                    ? buildInternalUrl(`/services/${service}`, locale)
                    : undefined
                }
              />
            );
          })()}

        {articleSecondHalf && (
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={rehypePlugins}>
            {articleSecondHalf}
          </ReactMarkdown>
        )}
      </article>

      <div className="flex my-6 min-h-[40px]">
        <Defer
          rootMargin="200px"
          idle={250}
          placeholder={<div className="h-[36px] w-64 rounded-md bg-muted/40" />}
        >
          <ShareButtons url={articleUrl} title={article.title} locale={locale} />
        </Defer>
      </div>

      <PageFaq
        compact
        nonce={nonce}
        title={ressources.FAQ?.Title || "FAQ"}
        items={faqEntries(article.faq)}
      />

      {references.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold mb-2">
            {ressources.References || "Sources"}
          </h2>
          <ul className="list-disc pl-6">
            {references.map((ref) => {
              const value = ressources[ref.labelKey];
              const resolvedLabel =
                typeof value === "string" ? value : ref.labelKey;
              return (
                <li key={ref.url}>
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
                  >
                    {resolvedLabel}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <RelatedArticles currentSlug={params.slug} locale={locale} />

      {(() => {
        const title =
          ressources.banner?.questions_about_article ||
          "Questions about this article?";
        const description =
          ressources.banner?.banner_body ||
          "Our experts are here to help you understand the details and implications for your business. Get personalized advice tailored to your situation.";
        const buttonText =
          ressources.banner?.contact_button || "Contact our team";
        const whatsappRaw = ressources.banner?.whatsapp_button;
        const whatsappLabel =
          whatsappRaw && whatsappRaw !== "banner.whatsapp_button" ? whatsappRaw : "";
        return (
          <ContactSection
            locale={locale}
            title={title}
            description={description}
            buttonText={buttonText}
            primaryCta="article_end_contact"
            secondary={
              whatsappLabel
                ? {
                    href: getWhatsAppLink(locale, article.title),
                    label: whatsappLabel,
                    channel: "whatsapp",
                    placement: "article_end",
                  }
                : undefined
            }
          />
        );
      })()}
    </div>
  );
}

// Enumerate slugs from the canonical French source at build-time (FR is canonical across tooling).
export async function generateStaticParams() {
  const articles = await getArticles("fr");
  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata(props: Params) {
  const params = await props.params;
  const locale: Locale = isValidLocale(params.locale) ? params.locale : "fr";
  const frArticle = await getArticle("fr", params.slug);

  const localArticle = await getArticle(locale, params.slug);
  // If slug doesn't exist at all in this locale, return 404
  if (locale !== "fr" && !localArticle) return notFound();

  // Check if this is a duplicate/untranslated article (content identical to FR)
  // If so, return 404 to prevent soft 404 issues with Google
  if (locale !== "fr" && !isGenuineTranslation(localArticle, frArticle)) {
    // This is duplicate content - return 404 to avoid soft 404 reports
    return notFound();
  }
  const article = localArticle ?? frArticle;
  if (!article) return {};

  const validLocales = await getValidLocalesForSlug(params.slug);

  const reading = article.content ? estimateReadingTime(article.content) : null;
  const meta = await getPageMetadata(
    locale,
    `/ressources/articles/${params.slug}`,
    {
      articleTitle: article.title,
      articleDescription: article.description,
      articleMetaTitle: article.metaTitle,
      articleMetaDescription: article.metaDescription,
      validLocales,
    }
  );

  return {
    // Title and description come from getPageMetadata: metaTitle and
    // metaDescription when written, sized for the SERP otherwise.
    ...meta,
    openGraph: {
      ...meta.openGraph,
      type: "article",
      publishedTime: article.date,
      modifiedTime: article.updated,
    },
    robots: {
      index: true,
      follow: true,
    },
    other: {
      ...(meta.other || {}),
      estimatedReadingTime: reading ? reading.timeRequiredISO : undefined,
    },
  };
}

function formatDateDeterministic(date?: string, locale: string = "en") {
  if (!date) return "";
  try {
    // Normalize locale (fallback chain)
    const loc = locale || "en";
    return new Intl.DateTimeFormat(loc, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(date));
  } catch (e) {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(new Date(date));
    } catch {
      return new Date(date).toISOString().split("T")[0];
    }
  }
}
