import { SITE_LOGO, siteLogoImageObject } from "./site-logo";
import { Metadata } from "next";
import { ogImageFor } from "./public-pages";
import { Locale, locales } from "./i18n";
import fs from "fs";
import { join as pathJoin } from "path";
import { buildInternalUrl } from "./paths";
import { CHAT_WEBSITE_SUMMARY, COMPANY, HOSTING } from "../data/commercial-facts";
import { areaServedSchema, registeredAddressSchema } from "./structuredData";

const siteUrl = "https://houle.ai";
const brand = "houle";

interface MetadataConfig {
  default: {
    title: string;
    description: string;
    keywords: string;
    author: string;
    siteName: string;
  };
  pages: Record<
    string,
    {
      title: string;
      description: string;
      keywords: string;
    }
  >;
  dynamic: {
    articles: {
      titleTemplate: string;
      descriptionTemplate: string;
      keywords: string;
    };
    solutions?: {
      titleTemplate: string;
      descriptionTemplate: string;
      keywords: string;
    };
  };
}

const metadataConfigCache = new Map<Locale, MetadataConfig>();

// Function to load metadata config for a specific locale
async function loadMetadataConfig(locale: Locale): Promise<MetadataConfig> {
  const cached = metadataConfigCache.get(locale);
  if (cached) return cached;

  const readMetadata = (loc: string): MetadataConfig | null => {
    try {
      const filePath = pathJoin(
        process.cwd(),
        "src",
        "translations",
        loc,
        "metadata.json",
      );
      if (!fs.existsSync(filePath)) return null;
      const fileContent = fs.readFileSync(filePath, "utf8");
      return JSON.parse(fileContent);
    } catch {
      return null;
    }
  };

  const primary = readMetadata(locale);
  const fallback = primary ? null : readMetadata("en");

  if (!primary && !fallback) {
    throw new Error(`Metadata config not found for locale ${locale}`);
  }

  const resolved = primary ?? fallback!;
  metadataConfigCache.set(locale, resolved);
  return resolved;
}

const hreflangFor = (loc: Locale): string => {
  switch (loc) {
    case "fr":
      return "fr-CH";
    case "de":
      return "de-CH";
    case "es":
      return "es-ES";
    case "pt":
      return "pt-PT";
    default:
      return "en";
  }
};

export async function getPageMetadata(
  locale: Locale,
  path: string,
  customData?: {
    articleTitle?: string;
    articleDescription?: string;
    /** Used verbatim as <title> when set (no brand suffix). */
    articleMetaTitle?: string;
    /** Used verbatim as meta description when set. */
    articleMetaDescription?: string;
    validLocales?: Locale[];
  },
): Promise<Metadata> {
  const config = await loadMetadataConfig(locale);

  // Normalize path for consistent lookup (remove trailing slash for lookup)
  const normalizedPath = path === "/" ? "/" : path.replace(/\/+$/, "");

  // Respect placeholder locales (e.g., PLACEHOLDER_LOCALES="es,pt") to avoid
  // indexing incomplete placeholder locales. When a locale is marked as a
  // placeholder we will set robots.index/follow to false.
  function getPlaceholderLocales(): Set<Locale> {
    const raw = process.env.PLACEHOLDER_LOCALES || "";
    return new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean) as Locale[],
    );
  }
  const placeholderLocales = getPlaceholderLocales();

  // Get page-specific metadata or fall back to default
  const pageData = config.pages[normalizedPath] || config.default;

  let title = pageData.title;
  let description = pageData.description;

  // Handle dynamic pages (like articles)
  if (
    normalizedPath.startsWith("/ressources/articles/") &&
    customData?.articleTitle
  ) {
    // SERP lengths: about 60 characters for the title, 155 for the
    // description. A metaTitle/metaDescription written for the article wins;
    // otherwise the brand suffix is only added when it still fits.
    const branded = config.dynamic.articles.titleTemplate.replace(
      "{articleTitle}",
      customData.articleTitle,
    );
    title =
      customData.articleMetaTitle ||
      (branded.length <= 60 ? branded : customData.articleTitle);
    description = customData.articleMetaDescription || customData.articleDescription || description;
  } else if (
    normalizedPath.startsWith("/solutions/") &&
    normalizedPath !== "/solutions" &&
    config.dynamic.solutions &&
    customData?.articleTitle
  ) {
    const branded = config.dynamic.solutions.titleTemplate.replace(
      "{title}",
      customData.articleTitle,
    );
    const promo = config.dynamic.solutions.descriptionTemplate.replace(
      "{description}",
      customData.articleDescription || "",
    );
    title = branded.length <= 60 ? branded : customData.articleTitle;
    description = promo.length <= 155 ? promo : customData.articleDescription || description;
  }

  // The root layout appends " - houle" to plain titles. Titles that already
  // name the brand, and article and solution titles (sized for the SERP
  // above), are used as they are so the brand never appears twice.
  const isDynamicPage =
    normalizedPath.startsWith("/ressources/articles/") ||
    (normalizedPath.startsWith("/solutions/") && normalizedPath !== "/solutions");
  const documentTitle: Metadata["title"] =
    isDynamicPage || /\bhoule\b/i.test(title) ? { absolute: title } : title;

  const canonicalPath = buildInternalUrl(normalizedPath, locale);

  // Determine which locales to include in alternates
  // If validLocales is provided, use only those; otherwise use all locales
  // This allows dynamic pages (like articles) to limit alternates to actual content
  // while static pages continue to include all locales for backward compatibility
  const localesToInclude = customData?.validLocales ?? locales;

  const alternateUrls: Record<string, string> = {};
  for (const loc of localesToInclude) {
    const key = hreflangFor(loc);
    alternateUrls[key] = `${siteUrl}${buildInternalUrl(normalizedPath, loc)}`;
  }

  const ogLocale =
    locale === "fr"
      ? "fr_CH"
      : locale === "de"
        ? "de_CH"
        : locale === "es"
          ? "es_ES"
          : locale === "pt"
            ? "pt_PT"
            : "en_US";

  // Per-page share image (FR/EN pages of the sitemap, src/lib/public-pages.ts);
  // other locales and pages keep the per-language image.
  const pageOgImage = await ogImageFor(locale, normalizedPath);
  const ogImageWebp = pageOgImage ?? `/assets/og/og-${locale}.webp`;
  const ogImageAvif = `/assets/og/og-${locale}.avif`;
  const ogAlt = pageOgImage
    ? title
    : `houle.ai — independent AI consulting in Geneva & Lausanne | open-source models hosted in Switzerland`;

  const metadata: Metadata = {
    metadataBase: new URL(siteUrl),
    title: documentTitle,
    description,
    keywords: pageData.keywords || config.default.keywords,
    authors: [{ name: config.default.author }],
    creator: config.default.author,
    publisher: config.default.siteName,
    robots: {
      index: !placeholderLocales.has(locale),
      follow: !placeholderLocales.has(locale),
      googleBot: {
        index: !placeholderLocales.has(locale),
        follow: !placeholderLocales.has(locale),
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      type: normalizedPath.startsWith("/ressources/articles/") ? "article" : "website",
      locale: ogLocale,
      url: `${siteUrl}${canonicalPath}`,
      title,
      description,
      siteName: config.default.siteName,
      images: [
        {
          url: ogImageWebp,
          width: 1200,
          height: 630,
          alt: ogAlt,
          type: "image/webp",
        },
        ...(pageOgImage
          ? []
          : [
              {
                url: ogImageAvif,
                width: 1200,
                height: 630,
                alt: ogAlt,
                type: "image/avif",
              },
            ]),
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageWebp],
    },
    icons: {
      icon: [
        {
          url: "/favicon.svg",
          type: "image/svg+xml",
        },
        {
          url: "/favicon.ico",
          sizes: "any",
        },
        {
          url: "/favicon.png",
          type: "image/png",
          sizes: "32x32",
        },
      ],
      apple: [
        {
          url: "/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
    },
    alternates: {
      canonical: `${siteUrl}${canonicalPath}`,
      languages: Object.assign(
        {
          "x-default": (() => {
            const defaultLocale: Locale = localesToInclude.includes(
              "fr" as Locale,
            )
              ? "fr"
              : localesToInclude[0];
            return `${siteUrl}${buildInternalUrl(normalizedPath, defaultLocale)}`;
          })(),
        },
        alternateUrls,
      ),
      types: {
        "application/rss+xml": `${siteUrl}/${locale}/feed.xml/`,
      },
    },
    other: {
      "msvalidate.01": "C5C559E7A2F5598C1884F1DB1EBB8AA6",
    },
  };

  return metadata;
}

// Helper function for static pages (backward compatibility)
export async function generateMetadataForPage(
  localeOrPath: Locale | string,
  path?: string,
): Promise<Metadata> {
  if (typeof localeOrPath === "string" && !path) {
    // Old signature: generateMetadataForPage("/path") - default to English
    return await getPageMetadata("en" as Locale, localeOrPath);
  } else if (typeof localeOrPath === "string" && path) {
    // New signature: generateMetadataForPage(locale, path)
    return await getPageMetadata(localeOrPath as Locale, path);
  } else {
    // New signature: generateMetadataForPage(locale, path)
    return await getPageMetadata(localeOrPath as Locale, path || "/");
  }
}

// Helper function for dynamic pages (like articles)
export async function generateMetadataForArticle(
  localeOrSlug: Locale | string,
  slugOrTitle?: string,
  titleOrDescription?: string,
  description?: string,
  validLocales?: Locale[],
): Promise<Metadata> {
  if (
    typeof localeOrSlug === "string" &&
    slugOrTitle &&
    titleOrDescription &&
    !description
  ) {
    // Old signature: generateMetadataForArticle(slug, title, description)
    return await getPageMetadata(
      "en" as Locale,
      `/ressources/articles/${localeOrSlug}`,
      {
        articleTitle: slugOrTitle,
        articleDescription: titleOrDescription,
        validLocales,
      },
    );
  } else {
    // New signature: generateMetadataForArticle(locale, slug, title, description, validLocales)
    return await getPageMetadata(
      localeOrSlug as Locale,
      `/ressources/articles/${slugOrTitle}`,
      {
        articleTitle: titleOrDescription,
        articleDescription: description,
        validLocales,
      },
    );
  }
}

export function generateOrganizationStructuredData() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    // Same facts as buildOrganizationSchema (src/lib/structuredData.ts), same @id.
    name: "houle.ai",
    legalName: "West Bay SA",
    taxID: COMPANY.uid,
    alternateName: ["Houle", "houle"],
    description:
      "houle is an independent Geneva AI consulting and integration firm that chooses the right model for each use case, including models hosted in Switzerland when professional secrecy or data requirements call for it.",
    url: siteUrl,
    foundingDate: COMPANY.foundingDate,
    email: COMPANY.email,
    slogan: "The right AI model for each case, hosted in Switzerland when it matters",
    logo: siteLogoImageObject(),
    image: SITE_LOGO.url,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: COMPANY.email,
      availableLanguage: [
        "English",
        "French",
        "German",
        "Spanish",
        "Portuguese",
      ],
      areaServed: "CH",
    },
    address: registeredAddressSchema(),
    geo: {
      "@type": "GeoCoordinates",
      latitude: 46.2667,
      longitude: 6.1569,
    },
    areaServed: areaServedSchema(),
    sameAs: ["https://www.linkedin.com/company/houle-ai/"],
    knowsAbout: [
      "Artificial Intelligence",
      "AI consulting",
      "AI use-case selection",
      "Large Language Models",
      "Open-source language models",
      "Llama",
      "Mistral",
      "Qwen",
      "Gemma",
      "Self-hosted AI",
      "Swiss-hosted AI",
      "Data Sovereignty",
      "Swiss Federal Act on Data Protection (nLPD / FADP)",
      "Professional and medical secrecy",
      "Human-in-the-loop AI",
      "AI governance",
      "Case triage automation",
      "Document processing automation",
      "Retrieval-augmented generation",
      "Azure OpenAI",
      "Microsoft 365",
      "Power Automate",
      "SharePoint",
      "Private AI Solutions",
      "Business Automation",
    ],
    parentOrganization: {
      "@type": "Corporation",
      name: "West Bay SA",
      legalName: "West Bay SA",
      sameAs: ["https://www.zefix.ch/fr/search/entity/list/firm/3858"],
      address: registeredAddressSchema(),
    },
  };
}

/**
 * Generate Service structured data for Enterprise GPT Solutions
 */
export function generateEnterpriseGPTServiceStructuredData(locale: string = "en") {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${siteUrl}/#enterprise-gpt-service`,
    name: "Swiss GPT",
    description: HOSTING.swissGptDescription,
    serviceType: ["Enterprise AI Platform", "Private GPT", "Swiss-hosted AI", "Data Sovereignty", "nLPD/GDPR Compliance", "Swiss Azure Hosting"],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Enterprise GPT Features",
      itemListElement: [
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "Swiss-Hosted GPT",
            description: "The managed service hosts the language model on Microsoft Azure in Switzerland.",
          },
        },
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "Document Intelligence",
            description: "AI-powered document analysis with human-in-the-loop validation",
          },
        },
      ],
    },
    url: `${siteUrl}/${locale}/products/swiss-gpt/`,
    provider: {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "houle.ai",
      legalName: "West Bay SA",
    },
    areaServed: areaServedSchema(),
    availableChannel: {
      "@type": "ServiceChannel",
      serviceUrl: `${siteUrl}/${locale}/contact/`,
      serviceType: "Consultation",
    },
    termsOfService: `${siteUrl}/${locale}/legal/terms/`,
    category: "Business Technology Services",
    audience: {
      "@type": "Audience",
      audienceType: "Enterprise",
    },
  };
}

/**
 * Generate Service structured data for Swiss AI Integration
 */
export function generateSwissAIIntegrationStructuredData(locale: string = "en") {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${siteUrl}/#swiss-ai-integration`,
    name: "Swiss-Hosted AI Integration",
    description:
      "Vendor-neutral AI integration services: use-case selection, model choice (proprietary or open source), pilot, production and governance. Open-source models can be self-hosted or run in a Swiss cloud so that data and inference stay in Switzerland; Microsoft 365 and Power Platform integration where it fits.",
    serviceType: [
      "AI Integration Consulting",
      "AI Consulting",
      "Open-source Model Deployment",
      "Swiss-hosted AI",
      "Data Sovereignty",
      "Microsoft 365 Integration",
    ],
    url: `${siteUrl}/${locale}/services/ai-consulting/`,
    provider: {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "houle.ai",
      legalName: "West Bay SA",
    },
    areaServed: areaServedSchema(),
    availableChannel: {
      "@type": "ServiceChannel",
      serviceUrl: `${siteUrl}/${locale}/contact/`,
      serviceType: "Consultation",
    },
    category: "Professional IT Services",
    knowsAbout: [
      "Open-source language models (Llama, Mistral, Qwen, Gemma)",
      "Self-hosted and Swiss-cloud inference",
      "Microsoft Azure Switzerland",
      "Large Language Models (LLM)",
      "Human-in-the-loop AI",
      "Operational Efficiency",
      "Enterprise AI Governance",
    ],
  };
}

/**
 * Sitewide LocalBusiness / ProfessionalService markup (app/layout.tsx).
 * Address = registered address of West Bay SA; areas served and hosting
 * wording from src/data/commercial-facts.ts.
 */
export function generateLocalBusinessStructuredData() {
  return {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "ProfessionalService"],
    "@id": "https://houle.ai/#localbusiness",
    name: "houle.ai",
    alternateName: "houle",
    description:
      "houle is an independent Geneva AI consulting and integration firm that chooses the right model for each use case, including models hosted in Switzerland when professional secrecy or data requirements call for it.",
    url: "https://houle.ai",
    logo: SITE_LOGO.url,
    image: "https://houle.ai/assets/og/og-en.webp",
    email: COMPANY.email,
    address: registeredAddressSchema(),
    geo: {
      "@type": "GeoCoordinates",
      latitude: 46.2667,
      longitude: 6.1569,
    },
    openingHours: ["Mo-Fr 09:00-18:00"],
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "18:00",
    },
    areaServed: areaServedSchema(),
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "AI Consulting and Integration Services",
      itemListElement: [
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "AI Consulting Geneva",
            description: "Vendor-neutral AI consulting: use-case selection, model choice including open-source models hosted in Switzerland, pilot and production",
          },
        },
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "Microsoft 365 Consulting",
            description: "Power Automate, SharePoint, Power BI, and SPFx expertise",
          },
        },
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "SoftwareApplication",
            name: "Swiss GPT",
            description: HOSTING.swissGptDescription,
          },
        },
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "AI agents",
            description: HOSTING.agentsDescription,
          },
        },
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "Chat-managed website",
            description: CHAT_WEBSITE_SUMMARY,
          },
        },
      ],
    },
    sameAs: ["https://www.linkedin.com/company/houle-ai/"],
    parentOrganization: {
      "@type": "Corporation",
      name: "West Bay SA",
      legalName: "West Bay SA",
      sameAs: ["https://www.zefix.ch/fr/search/entity/list/firm/3858"],
      taxID: COMPANY.uid,
      address: registeredAddressSchema(),
    },
  } as const;
}
