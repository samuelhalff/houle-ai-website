/**
 * Structured Data (JSON-LD) builder utilities.
 * Keep objects small & serialisable – we only assemble plain JSON here.
 * All functions return POJOs ready to be stringified.
 * Commercial facts (prices, hosting wording, address, areas served) come from
 * src/data/commercial-facts.ts.
 */
import { CHAT_WEBSITE_SUMMARY, COMPANY, CURRENCY, HOSTING, VAT_INCLUDED, type ChatTierView } from "../data/commercial-facts";
import { SITE_LOGO, siteLogoImageObject } from "./site-logo";

/** Areas served, from the registry: cities, then the country. */
export function areaServedSchema() {
  return [
    ...COMPANY.areasServed.cities.map((name) => ({ "@type": "City", name })),
    { "@type": "Country", name: COMPANY.areasServed.country },
  ];
}

/** Areas served as plain names (Service.areaServed). */
export function areaServedNames(): string[] {
  return [...COMPANY.areasServed.cities, COMPANY.areasServed.country];
}

/** Registered address of West Bay SA (not a service location). */
export function registeredAddressSchema() {
  return { "@type": "PostalAddress", ...COMPANY.registeredAddress };
}

export interface FAQEntry {
  question: string;
  answer: string;
}

export function buildFAQPage(entries: FAQEntry[], limit?: number) {
  const list = entries
    .filter((e) => e.question && e.answer)
    .slice(0, limit || entries.length)
    .map((e) => ({
      "@type": "Question",
      name: e.question,
      acceptedAnswer: { "@type": "Answer", text: e.answer },
    }));
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: list,
  } as const;
}

export interface HowToStep {
  name: string;
  text?: string;
  /** Optional extra details (e.g. tools, supplies) appended for later enrichment */
  image?: string;
  url?: string;
  /** Estimated time in ISO 8601 duration (e.g. PT10M) */
  estimatedTime?: string;
}

export interface HowToConfig {
  name: string;
  description: string;
  steps: HowToStep[];
  /** Total estimated time (ISO 8601) */
  totalTime?: string;
  /** Tools used across the process */
  tools?: string[];
  /** Supplies / materials required */
  supplies?: string[];
  /** Overall cost description */
  estimatedCost?: { currency: string; value: string; name?: string };
}

export function buildHowTo(cfg: HowToConfig) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: cfg.name,
    description: cfg.description,
    ...(cfg.totalTime ? { totalTime: cfg.totalTime } : {}),
    ...(cfg.estimatedCost
      ? {
          estimatedCost: {
            "@type": "MonetaryAmount",
            currency: cfg.estimatedCost.currency,
            value: cfg.estimatedCost.value,
            ...(cfg.estimatedCost.name ? { name: cfg.estimatedCost.name } : {}),
          },
        }
      : {}),
    ...(cfg.tools
      ? { tool: cfg.tools.map((t) => ({ "@type": "HowToTool", name: t })) }
      : {}),
    ...(cfg.supplies
      ? {
          supply: cfg.supplies.map((s) => ({
            "@type": "HowToSupply",
            name: s,
          })),
        }
      : {}),
    step: cfg.steps.map((s, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      name: s.name,
      ...(s.text ? { text: s.text } : {}),
      ...(s.image ? { image: s.image } : {}),
      ...(s.url ? { url: s.url } : {}),
      ...(s.estimatedTime ? { estimatedTime: s.estimatedTime } : {}),
    })),
  } as const;
}

export interface BreadcrumbItem {
  name: string;
  item: string; // absolute URL
}

const homeNames = { fr: "Accueil", en: "Home", de: "Startseite", es: "Inicio", pt: "Início" };

export function buildBreadcrumbList(items: BreadcrumbItem[]) {
  const first = items[0]?.item;
  const root = first?.match(/^(https:\/\/houle\.ai\/(fr|en|de|es|pt)\/)/);
  if (root && first !== root[1]) {
    items = [{ name: homeNames[root[2] as keyof typeof homeNames], item: root[1] }, ...items];
  }
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.item,
    })),
  } as const;
}

export interface OrganizationAggregateRatingConfig {
  name: string;
  url: string;
  ratingValue: string;
  reviewCount: number;
  logo?: string;
}

export function buildOrganizationAggregateRating(
  cfg: OrganizationAggregateRatingConfig
) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: cfg.name,
    url: cfg.url,
    ...(cfg.logo ? { logo: cfg.logo } : {}),
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: cfg.ratingValue,
      reviewCount: cfg.reviewCount,
    },
  } as const;
}

export function buildWebSiteSearchAction(siteUrl: string) {
  // Potential future enhancement – not wired yet.
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    url: siteUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  } as const;
}

export interface ServiceSchemaConfig {
  name: string;
  description: string;
  serviceType?: string;
  url: string; // absolute URL
  areaServed?: string[];
  provider?: { name: string; url?: string; logo?: string };
}

export function buildServiceSchema(cfg: ServiceSchemaConfig) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${cfg.url}#service`,
    name: cfg.name,
    description: cfg.description,
    ...(cfg.serviceType ? { serviceType: cfg.serviceType } : {}),
    ...(cfg.serviceType === "Consulting" ? {
      availableChannel: {
        "@type": "ServiceChannel",
        serviceUrl: cfg.url,
        availableLanguage: ["fr", "en", "de"],
      },
    } : {}),
    url: cfg.url,
    ...(cfg.areaServed ? { areaServed: cfg.areaServed } : {}),
    ...(cfg.provider
      ? {
          provider: {
            "@type": "Organization",
            ...(cfg.provider.url === "https://houle.ai" ? { "@id": "https://houle.ai/#organization" } : {}),
            name: cfg.provider.name,
            ...(cfg.provider.url ? { url: cfg.provider.url } : {}),
            ...(cfg.provider.logo ? { logo: cfg.provider.logo } : {}),
          },
        }
      : {}),
    audience: {
      "@type": "Audience",
      audienceType: "Business",
    },
    category: "Professional Services",
  } as const;
}

export interface ProductSchemaConfig {
  name: string;
  description: string;
  url: string;
  brand?: string;
  offers: {
    price: string;
    priceCurrency: string;
  };
}

export function buildProductSchema(cfg: ProductSchemaConfig) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: cfg.name,
    description: cfg.description,
    url: cfg.url,
    brand: {
      "@type": "Organization",
      name: cfg.brand || "houle.ai",
    },
    offers: {
      "@type": "Offer",
      availability: "https://schema.org/PreOrder",
      price: cfg.offers.price,
      priceCurrency: cfg.offers.priceCurrency,
    },
  } as const;
}

export interface LocalBusinessConfig {
  name: string;
  description: string;
  url: string;
  logo: string;
  telephone?: string;
  email: string;
  address: {
    streetAddress: string;
    postalCode: string;
    addressLocality: string;
    addressCountry: string;
  };
  geo?: {
    latitude: number;
    longitude: number;
  };
  openingHours?: string[];
  priceRange?: string;
  areaServed?: string[];
}

export function buildLocalBusiness(cfg: LocalBusinessConfig) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": cfg.url,
    name: cfg.name,
    description: cfg.description,
    url: cfg.url,
    logo: cfg.logo,
    ...(cfg.telephone ? { telephone: cfg.telephone } : {}),
    email: cfg.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: cfg.address.streetAddress,
      postalCode: cfg.address.postalCode,
      addressLocality: cfg.address.addressLocality,
      addressCountry: cfg.address.addressCountry,
    },
    ...(cfg.geo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: cfg.geo.latitude,
            longitude: cfg.geo.longitude,
          },
        }
      : {}),
    ...(cfg.openingHours ? { openingHours: cfg.openingHours } : {}),
    ...(cfg.priceRange ? { priceRange: cfg.priceRange } : {}),
    ...(cfg.areaServed ? { areaServed: cfg.areaServed } : {}),
  } as const;
}

export function buildOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "https://houle.ai/#organization",
    name: "houle.ai",
    legalName: "West Bay SA",
    founder: {
      "@type": "Person",
      "@id": "https://ark-fid.ch/fr/team/samuel-halff/#person",
      name: "Samuel Halff",
      url: "https://ark-fid.ch/fr/team/samuel-halff/",
      sameAs: ["https://www.linkedin.com/in/samuelhalff"],
    },
    taxID: COMPANY.uid,
    alternateName: ["Houle", "houle"],
    url: "https://houle.ai",
    logo: siteLogoImageObject(),
    image: SITE_LOGO.url,
    email: COMPANY.email,
    description:
      "houle is an independent Geneva AI consulting and integration firm that chooses the right model for each use case, including models hosted in Switzerland when professional secrecy or data requirements call for it.",
    foundingDate: COMPANY.foundingDate,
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
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "AI Products and Services",
      itemListElement: [
        {
          "@type": "OfferCatalog",
          name: "AI Products",
          itemListElement: [
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "SoftwareApplication",
                name: "Swiss GPT",
                description: HOSTING.swissGptDescription,
                applicationCategory: "BusinessApplication",
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "SoftwareApplication",
                name: "AI for Word",
                description: "AI-powered add-in for Microsoft Word",
                applicationCategory: "BusinessApplication",
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "SoftwareApplication",
                name: "AI for Outlook",
                description: "AI-powered add-in for Microsoft Outlook",
                applicationCategory: "BusinessApplication",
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
        {
          "@type": "OfferCatalog",
          name: "Consulting Services",
          itemListElement: [
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "AI Consulting",
                description:
                  "Vendor-neutral AI consulting: discovery workshop, use-case selection, model choice including open-source models hosted in Switzerland, pilot, production and governance",
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Microsoft 365 Consulting",
                description:
                  "Microsoft 365 optimization, Power Platform, and SharePoint consulting",
              },
            },
          ],
        },
      ],
    },
    parentOrganization: {
      "@type": "Corporation",
      name: "West Bay SA",
      legalName: "West Bay SA",
      sameAs: ["https://www.zefix.ch/fr/search/entity/list/firm/3858"],
      address: registeredAddressSchema(),
    },
  } as const;
}

/**
 * Chat-managed website: Service with one Offer per tier (setup + monthly
 * fee) and one per alternative payment arrangement. Amounts come from the
 * registry; names and descriptions from the visible localized copy.
 */
export function buildChatWebsiteServiceSchema(cfg: { name: string; description: string; url: string; tiers: ChatTierView[]; conditions?: string }) {
  // Conditions shown next to the price (e.g. the separate ChatGPT/Claude subscription).
  const withConditions = (text: string) => (cfg.conditions ? `${text} ${cfg.conditions}` : text);
  const price = (name: string, amount: number, monthly: boolean) => ({
    "@type": monthly ? "UnitPriceSpecification" : "PriceSpecification",
    name,
    price: amount,
    priceCurrency: CURRENCY,
    ...(monthly ? { unitCode: "MON" } : {}),
    valueAddedTaxIncluded: VAT_INCLUDED,
  });
  const offers = cfg.tiers.flatMap((v) => {
    const main = {
      "@type": "Offer",
      name: `${cfg.name}: ${v.name}`,
      description: withConditions(v.includes),
      url: cfg.url,
      priceCurrency: CURRENCY,
      priceSpecification: [price(v.setup, v.tier.setupChf, false), price(v.monthly, v.tier.monthlyChf, true)],
    };
    const alt = v.tier.alternative;
    if (!alt || !v.alternative) return [main];
    return [
      main,
      {
        "@type": "Offer",
        name: `${cfg.name}: ${v.name} (${alt.commitmentMonths} × ${CURRENCY} ${alt.monthlyChf})`,
        description: withConditions(`${v.includes} ${v.alternative}`),
        url: cfg.url,
        priceCurrency: CURRENCY,
        priceSpecification: [price(v.alternative, alt.monthlyChf, true)],
        eligibleDuration: { "@type": "QuantitativeValue", value: alt.commitmentMonths, unitCode: "MON" },
      },
    ];
  });
  return {
    ...buildServiceSchema({
      name: cfg.name,
      description: cfg.description,
      serviceType: "Website design and hosting",
      url: cfg.url,
      areaServed: areaServedNames(),
      provider: { name: "houle.ai", url: "https://houle.ai", logo: SITE_LOGO.url },
    }),
    offers,
  };
}

/**
 * Swiss AI Integration service schema for compliance-focused buyers
 */
export function buildSwissAIIntegrationServiceSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": "https://houle.ai/#swiss-ai-integration",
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
    url: "https://houle.ai/en/services/ai-consulting/",
    provider: {
      "@type": "Organization",
      "@id": "https://houle.ai/#organization",
      name: "houle.ai",
      legalName: "West Bay SA",
    },
    areaServed: areaServedSchema(),
    availableChannel: {
      "@type": "ServiceChannel",
      serviceUrl: "https://houle.ai/en/contact/",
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
  } as const;
}
