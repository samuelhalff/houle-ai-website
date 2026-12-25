/**
 * Single catalogue of the products and services pages: the navigation
 * (desktop dropdowns and mobile menu), the footer, the products and services
 * hubs and the AI index (public/llms.txt) all list exactly these entries.
 * Adding a page here adds it everywhere; the guards (src/lib/catalogue.test.ts
 * and scripts/check-built-site.mjs) fail if one of them misses an entry.
 *
 * Paths are locale-free with a trailing slash; prefix with `/<locale>`.
 */
import type { Locale } from "./i18n-locales";
import type { NavData } from "../components/navigation/types";

type Text = Record<Locale, string>;

export type CatalogueEntry = {
  id: string;
  kind: "product" | "service";
  path: string;
  /** Name used everywhere (menus, footer, hub cards, AI index). */
  title: Text;
  /** Short line under the name in the menus. */
  description: Text;
};

export const CATALOGUE: readonly CatalogueEntry[] = [
  {
    id: "ai-agents",
    kind: "product",
    path: "/products/ai-agents/",
    title: {
      fr: "Agents IA",
      en: "AI Agents",
      de: "KI-Agenten",
      es: "Agentes de IA",
      pt: "Agentes de IA",
    },
    description: {
      fr: "Agents IA spécialisés, hébergement choisi par projet",
      en: "Specialised AI agents, hosting chosen per project",
      de: "Spezialisierte KI-Agenten, Hosting je nach Projekt",
      es: "Agentes de IA especializados, alojamiento según el proyecto",
      pt: "Agentes de IA especializados, alojamento por projeto",
    },
  },
  {
    id: "word-addin",
    kind: "product",
    path: "/products/word-addin/",
    title: {
      fr: "Add-in Word",
      en: "Word Add-in",
      de: "KI-Add-in für Word",
      es: "Add-in para Word",
      pt: "Add-in para Word",
    },
    description: {
      fr: "Assistant IA pour Microsoft Word",
      en: "AI assistant for Microsoft Word",
      de: "KI-Assistent für Microsoft Word",
      es: "Asistente IA para Microsoft Word",
      pt: "Assistente IA para Microsoft Word",
    },
  },
  {
    id: "outlook-addin",
    kind: "product",
    path: "/products/outlook-addin/",
    title: {
      fr: "Add-in Outlook",
      en: "Outlook Add-in",
      de: "KI-Add-in für Outlook",
      es: "Add-in para Outlook",
      pt: "Add-in para Outlook",
    },
    description: {
      fr: "Assistant IA pour Outlook",
      en: "AI assistant for Microsoft Outlook",
      de: "KI-Assistent für Outlook",
      es: "Asistente IA para Outlook",
      pt: "Assistente IA para Outlook",
    },
  },
  {
    id: "swiss-gpt",
    kind: "product",
    path: "/products/swiss-gpt/",
    title: {
      fr: "GPT Suisse",
      en: "Swiss GPT",
      de: "Swiss GPT",
      es: "Swiss GPT",
      pt: "Swiss GPT",
    },
    description: {
      fr: "Plateforme GPT privée, hébergement en Suisse possible",
      en: "Private GPT platform, Swiss hosting available",
      de: "Private GPT-Plattform, Hosting in der Schweiz möglich",
      es: "Plataforma GPT privada, alojamiento en Suiza posible",
      pt: "Plataforma GPT privada, alojamento na Suíça possível",
    },
  },
  {
    id: "chat-website",
    kind: "product",
    path: "/products/chat-website/",
    title: {
      fr: "Site web géré par chat",
      en: "Chat-managed website",
      de: "Website mit Chat-Pflege",
      es: "Sitio web gestionado por chat",
      pt: "Site gerido por chat",
    },
    description: {
      fr: "Votre site, modifié en discutant avec l'IA",
      en: "Your site, updated by chatting with AI",
      de: "Ihre Website, per Chat mit KI geändert",
      es: "Su web, modificada conversando con la IA",
      pt: "O seu site, alterado a conversar com a IA",
    },
  },
  {
    id: "ai-consulting",
    kind: "service",
    path: "/services/ai-consulting/",
    title: {
      fr: "Conseil en IA",
      en: "AI consulting",
      de: "KI-Beratung",
      es: "Consultoría IA",
      pt: "Consultoria IA",
    },
    description: {
      fr: "Conseil indépendant, du cas d'usage au choix du modèle, open source compris",
      en: "Independent advice, from use case to model choice, open source included",
      de: "Unabhängige Beratung, vom Anwendungsfall bis zur Modellwahl, auch Open Source",
      es: "Consultoría independiente, del caso de uso a la elección del modelo, también código abierto",
      pt: "Consultoria independente, do caso de uso à escolha do modelo, incluindo código aberto",
    },
  },
  {
    id: "microsoft-consulting",
    kind: "service",
    path: "/services/microsoft-consulting/",
    title: {
      fr: "Conseil Microsoft",
      en: "Microsoft consulting",
      de: "Microsoft-Beratung",
      es: "Consultoría Microsoft",
      pt: "Consultoria Microsoft",
    },
    description: {
      fr: "Azure, Power Automate, SharePoint, Power BI et SPFx",
      en: "Azure, Power Automate, SharePoint, Power BI and SPFx",
      de: "Azure, Power Automate, SharePoint, Power BI und SPFx",
      es: "Azure, Power Automate, SharePoint, Power BI y SPFx",
      pt: "Azure, Power Automate, SharePoint, Power BI e SPFx",
    },
  },
];

export const PRODUCTS = CATALOGUE.filter((entry) => entry.kind === "product");
export const SERVICES = CATALOGUE.filter((entry) => entry.kind === "service");

const NAV_LABELS: Record<Locale, NavData["labels"]> = {
  fr: {
    home: "Accueil",
    products: "Produits",
    services: "Services",
    ressources: "Ressources",
    contact: "Contact",
    mobileNavigation: "Menu",
    allProducts: "Tous les produits",
    allServices: "Tous les services",
  },
  en: {
    home: "Home",
    products: "Products",
    services: "Services",
    ressources: "Resources",
    contact: "Contact",
    mobileNavigation: "Menu",
    allProducts: "All products",
    allServices: "All services",
  },
  de: {
    home: "Startseite",
    products: "Produkte",
    services: "Dienstleistungen",
    ressources: "Ressourcen",
    contact: "Kontakt",
    mobileNavigation: "Menü",
    allProducts: "Alle Produkte",
    allServices: "Alle Dienstleistungen",
  },
  es: {
    home: "Inicio",
    products: "Productos",
    services: "Servicios",
    ressources: "Recursos",
    contact: "Contacto",
    mobileNavigation: "Menú",
    allProducts: "Todos los productos",
    allServices: "Todos los servicios",
  },
  pt: {
    home: "Início",
    products: "Produtos",
    services: "Serviços",
    ressources: "Recursos",
    contact: "Contato",
    mobileNavigation: "Menu",
    allProducts: "Todos os produtos",
    allServices: "Todos os serviços",
  },
};

export function getNavData(locale: Locale): NavData {
  const item = (entry: CatalogueEntry) => ({
    href: entry.path,
    title: entry.title[locale],
    description: entry.description[locale],
  });
  return {
    labels: NAV_LABELS[locale],
    products: PRODUCTS.map(item),
    services: SERVICES.map(item),
    hideProducts: false,
  };
}
