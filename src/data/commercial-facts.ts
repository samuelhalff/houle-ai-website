/**
 * Commercial facts of houle.ai: the single source for prices, inclusions,
 * conditions, hosting wording and company locations.
 *
 * Visible copy, metadata, JSON-LD (src/lib/structuredData.ts,
 * src/lib/metadata.ts), the Markdown exports (src/lib/public-pages.ts ->
 * /llms-full.txt) and public/llms.txt (scripts/generate-llms-txt.js) all read
 * from here. Translations never hold an amount: they carry tokens such as
 * {chat.pro.setup} that fillCommercial() replaces. Guard:
 * scripts/commercial-facts.test.js.
 *
 * The owner confirms the published product claims, opening hours and service
 * areas (DECISIONS.md, 2026-12-25).
 * Pure data and pure functions: no imports, so tests and scripts can load it.
 */

export const CURRENCY = "CHF" as const;
/** Every published price is excluding VAT. */
export const VAT_INCLUDED = false as const;

export type ChatWebsiteTierKey = "Essential" | "Pro" | "Premium";

export type ChatWebsiteTier = {
  key: ChatWebsiteTierKey;
  /** One-off setup fee, CHF excl. VAT. */
  setupChf: number;
  /** Monthly subscription, CHF excl. VAT. */
  monthlyChf: number;
  recommended: boolean;
  /** Alternative payment arrangement for the same tier, when one exists. */
  alternative?: { setupChf: 0; monthlyChf: number; commitmentMonths: number };
};

export const CHAT_WEBSITE = {
  path: "/products/chat-website",
  revised: "2026-10-27",
  evidence:
    "src/translations/fr/chat-website.json, Pricing and Faq.Q6 (French reference, same amounts in en/de/es/pt), commits 3c031db and 1bf9b5e of 27.10.2026",
  tiers: [
    {
      key: "Essential",
      setupChf: 990,
      monthlyChf: 29,
      recommended: false,
      alternative: { setupChf: 0, monthlyChf: 79, commitmentMonths: 24 },
    },
    { key: "Pro", setupChf: 1900, monthlyChf: 49, recommended: true },
    { key: "Premium", setupChf: 3900, monthlyChf: 149, recommended: false },
  ] as const satisfies readonly ChatWebsiteTier[],
  /** Each language beyond the first, one-off. */
  extraLanguageChf: 400,
  /** Help from houle included in every monthly subscription. */
  monthlyHelpMinutes: 30,
  /** A mock-up is shown before any commitment. */
  freePreview: true,
  /** The client's own ChatGPT or Claude subscription is not included. */
  aiSubscriptionIncluded: false,
  /** Conditional offer: only with an accounting mandate at Ark Fiduciaire. */
  arkAccountingClients: { setupWaived: true, freeMonths: 6 },
} as const;

/** One-line English summary for the sitewide offer catalogs (JSON-LD), built from CHAT_WEBSITE. */
export const CHAT_WEBSITE_SUMMARY =
  "Done-for-you website for small businesses, hosted in Switzerland. Owners make changes via ChatGPT or Claude. Each change is checked before publication. Pay a setup fee and a monthly subscription, or choose Essential with no setup fee at " +
  `${CURRENCY} ${CHAT_WEBSITE.tiers[0].alternative.monthlyChf} per month for ${CHAT_WEBSITE.tiers[0].alternative.commitmentMonths} months, excluding VAT` +
  (CHAT_WEBSITE.aiSubscriptionIncluded ? "." : ". The client’s ChatGPT or Claude subscription is separate and paid directly to the provider.") +
  (CHAT_WEBSITE.freePreview ? " A mock-up is shown before any commitment." : "");

/** Owner-confirmed hosting for the managed products. Other consulting deployments vary by project. */
export const HOSTING = {
  revised: "2026-12-25",
  perProject: true,
  options: ["Microsoft Azure (Swiss region)", "a Swiss cloud provider", "the client's own servers"],
  swissGptDescription:
    "Private GPT platform for enterprises with document analysis, email automation, and custom AI workflows. The managed service is hosted exclusively on Microsoft Azure Switzerland with complete data sovereignty over the model and data hosted there. For a custom deployment, customers can use their own Azure tenant or deploy open-source models on their own servers or with another Swiss host. In either setup, external web searches may send query terms to another service. Use only public queries without client data.",
  agentsDescription:
    "AI agents built with Azure AI Foundry and hosted on Azure in Switzerland. They execute actions through connected tools with human validation at each sensitive step. Your data stays within Switzerland.",
} as const;

/** Company facts. The registered address is not a service location. */
export const COMPANY = {
  revised: "2026-12-25",
  brand: "houle",
  foundingDate: "2024-01-01",
  legalName: "West Bay SA",
  uid: "CHE-107.892.984",
  email: "contact@houle.ai",
  registeredAddress: {
    streetAddress: "Chemin du Pré-Roset 19",
    addressLocality: "Genthod",
    addressRegion: "Geneva",
    postalCode: "1294",
    addressCountry: "CH",
  },
  /** Service areas from the organization and AI integration schemas. */
  areasServed: { cities: ["Geneva", "Lausanne", "Zürich", "Bern"], country: "Switzerland" },
} as const;

/* ---- Formatting ---- */

/** Swiss notation used across the site copy: "CHF 1'900". */
export function formatChf(amount: number): string {
  return `${CURRENCY} ${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, "'")}`;
}

export const chatTier = (key: ChatWebsiteTierKey): ChatWebsiteTier =>
  CHAT_WEBSITE.tiers.find((tier) => tier.key === key) as ChatWebsiteTier;

/** Token -> value. Locale independent: amounts and counts only. */
export function commercialTokens(): Record<string, string> {
  const tokens: Record<string, string> = {
    "chat.extraLanguage": formatChf(CHAT_WEBSITE.extraLanguageChf),
    "chat.helpMinutes": String(CHAT_WEBSITE.monthlyHelpMinutes),
    "chat.ark.freeMonths": String(CHAT_WEBSITE.arkAccountingClients.freeMonths),
  };
  for (const tier of CHAT_WEBSITE.tiers as readonly ChatWebsiteTier[]) {
    const id = tier.key.toLowerCase();
    tokens[`chat.${id}.setup`] = formatChf(tier.setupChf);
    tokens[`chat.${id}.monthly`] = formatChf(tier.monthlyChf);
    if (tier.alternative) {
      tokens[`chat.${id}.alt.monthly`] = formatChf(tier.alternative.monthlyChf);
      tokens[`chat.${id}.alt.months`] = String(tier.alternative.commitmentMonths);
    }
  }
  return tokens;
}

const TOKEN = /\{(chat\.[A-Za-z.]+)\}/g;

/** Replaces registry tokens in a translated string. Unknown tokens throw. */
export function fillCommercial(text: string): string {
  if (!text || !text.includes("{")) return text;
  const tokens = commercialTokens();
  return text.replace(TOKEN, (_, name: string) => {
    const value = tokens[name];
    if (value === undefined) throw new Error(`Unknown commercial token {${name}}`);
    return value;
  });
}

/** fillCommercial on every string of a JSON tree. */
export function fillCommercialDeep<T>(node: T): T {
  if (typeof node === "string") return fillCommercial(node) as T;
  if (Array.isArray(node)) return node.map((x) => fillCommercialDeep(x)) as T;
  if (node && typeof node === "object") {
    return Object.fromEntries(Object.entries(node as Record<string, unknown>).map(([k, v]) => [k, fillCommercialDeep(v)])) as T;
  }
  return node;
}

/* ---- Localised views shared by HTML, JSON-LD and Markdown ---- */

export type ChatTierView = {
  key: ChatWebsiteTierKey;
  name: string;
  recommended: boolean;
  setup: string;
  monthly: string;
  includes: string;
  alternative?: string;
  tier: ChatWebsiteTier;
};

/** Tier cards from the chat-website namespace (`s` returns filled strings). */
export function chatTierViews(s: (key: string) => string): ChatTierView[] {
  return (CHAT_WEBSITE.tiers as readonly ChatWebsiteTier[]).map((tier) => ({
    key: tier.key,
    tier,
    name: s(`Pricing.${tier.key}.Name`),
    recommended: tier.recommended,
    setup: s(`Pricing.${tier.key}.Setup`),
    monthly: s(`Pricing.${tier.key}.Monthly`),
    includes: s(`Pricing.${tier.key}.Includes`),
    alternative: tier.alternative ? s(`Pricing.${tier.key}.Alt`) : undefined,
  }));
}

/**
 * A price sentence followed by the conditions that change what the client
 * pays in total: the separate ChatGPT or Claude subscription sits next to
 * every chat-website price (hero offer note, pricing heading, llms-full.txt).
 */
export function withChatConditions(price: string, subscription: string): string {
  return CHAT_WEBSITE.aiSubscriptionIncluded ? price : `${price} ${subscription}`;
}

/** Pricing as Markdown lines (llms-full.txt): every tier, its name, the recommendation and the alternative. */
export function chatPricingMarkdown(s: (key: string) => string): string {
  const lines = [withChatConditions(s("Pricing.Description"), s("Pricing.Subscription")), ""];
  for (const v of chatTierViews(s)) {
    const label = v.recommended ? `${v.name} (${s("Pricing.Recommended")})` : v.name;
    lines.push(`- **${label}**: ${v.setup}, ${v.monthly}. ${v.includes}${v.alternative ? ` ${v.alternative}` : ""}`);
  }
  lines.push(
    "",
    s("Pricing.MonthlyIncludes"),
    "",
    s("Pricing.Preview"),
    "",
    `${s("Pricing.Options.Title")}: ${s("Pricing.Options.Text")}`,
    "",
    `${s("Pricing.Ark.Before")}${s("Pricing.Ark.Link")}${s("Pricing.Ark.After")}`,
  );
  return lines.join("\n");
}
