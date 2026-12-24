"use strict";

/**
 * =============================================================================
 * AI ARTICLE GENERATION SYSTEM - TOPIC SCOPE DOCUMENTATION
 * =============================================================================
 * 
 * This script generates articles for houle.ai, a vendor-neutral AI consulting
 * firm (Geneva). Microsoft 365 is one topic family among others.
 *
 * TOPIC SELECTION (enforced by code, not by the prompt):
 * ------------------------------------------------------
 * - Topics come from data/article-backlog.json (categories, intent, keywords
 *   per locale, service page to link to).
 * - scripts/lib/articleBacklog.js picks the next topic deterministically:
 *   never two consecutive articles of the same category, regulation/policy
 *   capped, under-represented and commercial-intent topics preferred, no
 *   topic used twice, near-duplicates of existing titles refused.
 * - Preview: node scripts/article-topic-plan.js --next 12
 * - Manual override: FORCE_TOPIC (backlog id or free text),
 *   FORCE_TOPIC_KEYWORDS, FORCE_TOPIC_CATEGORY, SKIP_TOPIC_ROTATION=1.
 * - Every article gets a CTA block linking to the topic's service page and to
 *   the contact page, in each locale, and carries topicId/topicFamily.
 * - Examples are illustrative scenarios: no named clients, no invented figures.
 *
 * FORBIDDEN TOPICS (Non-AI General Business Services):
 * -----------------------------------------------------
 * ❌ Comptabilité générale et tenue de livres (sauf si automatisée par IA)
 * ❌ TVA / VAT compliance générale (sauf si processus TVA automatisé par IA)
 * ❌ Services fiduciaires généraux non liés à l'IA
 * ❌ Gestion de la paie (salaires, AVS, LAA, LPP) sans contexte IA
 * ❌ Structure d'entreprise générique (SA, Sàrl, etc.) sans lien IA
 * ❌ Conseils juridiques ou fiscaux généraux
 * ❌ Réglementations commerciales suisses générales non liées à l'IA
 * ❌ Services de domiciliation d'entreprise
 * ❌ Audit financier traditionnel
 * 
 * WHY THIS RESTRICTION EXISTS:
 * ----------------------------
 * houle.ai provides AI consulting and automation, NOT general business services.
 * General accounting, VAT, fiduciary, and payroll services are offered by
 * ark-fid.ch (sister company). This separation ensures each brand maintains
 * clear positioning and serves its specific audience effectively.
 * 
 * VALIDATION APPROACH:
 * --------------------
 * 1. AI prompts explicitly exclude non-AI business topics
 * 2. Post-generation validation checks for off-topic keywords
 * 3. Articles are rejected if they focus on forbidden topics without AI context
 * 4. Better to reject an article than publish off-brand content
 * 
 * =============================================================================
 */

const fs = require("fs");
const path = require("path");

// Import trend and reference validation modules
const { buildSEOSuggestions, enrichKeywordsWithSuggest } = require("./lib/trends");
const { articleScaffolding } = require("./lib/seoScaffolding");
const articleBacklog = require("./lib/articleBacklog");
const topicScope = require("./lib/topicScope");
const {
  validateReferences,
  deduplicateByDomain,
  getFallbackReferences,
  isTrustedDomain,
} = require("./lib/referenceValidator");
const { applyArticleTaxonomy } = require("./lib/article-taxonomy");
const { fixCasing } = require("./lib/brandCasing");
// Article FAQ: rendered under the article and sent as FAQPage JSON-LD
// (app/[locale]/ressources/articles/[slug]/page.tsx), so it lives in its own
// field instead of a "## FAQ" section of the Markdown.
const FAQ_RULE =
  "- faq : 3 à 5 questions formulées comme de vraies recherches Google sur le sujet, réponse directe dès la première phrase (1 à 3 phrases, 350 caractères au plus), uniquement des faits présents dans l'article, texte brut sans Markdown. Pas de section FAQ dans content.";
const {
  buildStructureRules,
  buildNoFabricationRules,
  buildOriginalityRule,
  buildPractitionerRule,
  buildRefreshResearchPrompt,
  refreshArticles,
  validateArticleMetadata,
} = require("./lib/articleRefresh");

const rawArgs = process.argv.slice(2);
const args = new Set(rawArgs);
const APPLY = args.has("--apply");
const DRY = args.has("--dry-run");
const TRANSLATE_EXISTING = args.has("--translate-existing");
let MOCK_PATH = null;
let REFRESH_SLUGS = [];

for (const arg of rawArgs) {
  if (arg.startsWith("--mock=")) {
    MOCK_PATH = arg.slice("--mock=".length);
  }
  if (arg.startsWith("--refresh=")) {
    REFRESH_SLUGS = arg
      .slice("--refresh=".length)
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
}

function loadMockData(filePath) {
  try {
    const abs = path.isAbsolute(filePath)
      ? filePath
      : path.join(process.cwd(), filePath);
    return JSON.parse(fs.readFileSync(abs, "utf8"));
  } catch (error) {
    throw new Error(
      `Failed to load mock data from ${filePath}: ${error.message}`,
    );
  }
}

const MOCK_DATA = MOCK_PATH ? loadMockData(MOCK_PATH) : null;
const OFFLINE_MODE = process.env.OFFLINE_MODE === "1";
const REQUIRE_TRANSLATIONS =
  process.env.REQUIRE_TRANSLATIONS === "1" || process.env.CI === "true";
const AI_TWO_STEP = process.env.AI_TWO_STEP === "1";

const AZURE_AGENT_ENDPOINT = process.env.AZURE_AGENT_ENDPOINT;
const AZURE_AGENT_NAME = process.env.AZURE_AGENT_NAME;
const AZURE_AGENT_API_KEY = process.env.AZURE_AGENT_API_KEY;
const AZURE_AGENT_RESEARCH_NAME =
  process.env.AZURE_AGENT_RESEARCH_NAME || AZURE_AGENT_NAME;
const AZURE_AGENT_RESPONSES_API_VERSION =
  process.env.AZURE_AGENT_RESPONSES_API_VERSION || "2025-11-15-preview";
const AZURE_AGENT_FORCE_RESPONSES =
  process.env.AZURE_AGENT_FORCE_RESPONSES === "1";
const AZURE_AGENT_FALLBACK_TO_OPENAI =
  process.env.AZURE_AGENT_FALLBACK_TO_OPENAI === "1";
const AZURE_AGENT_RESPONSES_RETRIES = parseInt(
  process.env.AZURE_AGENT_RESPONSES_RETRIES || "4",
  10,
);
const AZURE_AGENT_RESPONSES_BACKOFF_MS = parseInt(
  process.env.AZURE_AGENT_RESPONSES_BACKOFF_MS || "15000",
  10,
);
const AZURE_AGENT_RESPONSES_BACKOFF_MAX_MS = parseInt(
  process.env.AZURE_AGENT_RESPONSES_BACKOFF_MAX_MS || "120000",
  10,
);
const AZURE_AGENT_RESPONSES_BACKOFF_JITTER_MS = parseInt(
  process.env.AZURE_AGENT_RESPONSES_BACKOFF_JITTER_MS || "2000",
  10,
);
const AZURE_AGENT_RESPONSES_TIMEOUT_MS = parseInt(
  process.env.AZURE_AGENT_RESPONSES_TIMEOUT_MS || "180000",
  10,
);
const AZURE_AGENT_RESPONSES_COOLDOWN_MS = parseInt(
  process.env.AZURE_AGENT_RESPONSES_COOLDOWN_MS || "8000",
  10,
);
const AZURE_AGENT_RESPONSES_MAX_OUTPUT_TOKENS = parseInt(
  process.env.AZURE_AGENT_RESPONSES_MAX_OUTPUT_TOKENS || "0",
  10,
);

const REFERENCE_MIN_COUNT = parseInt(process.env.REFERENCE_MIN_COUNT || "3", 10);
const REFERENCE_MAX_COUNT = parseInt(process.env.REFERENCE_MAX_COUNT || "6", 10);
const REFERENCE_MIN_TRUSTED_DOMAINS = parseInt(
  process.env.REFERENCE_MIN_TRUSTED_DOMAINS || "1",
  10,
);

const AZURE_OPENAI_ENDPOINT = process.env.AZURE_OPENAI_ENDPOINT;
const AZURE_OPENAI_API_KEY = process.env.AZURE_OPENAI_API_KEY;
const AZURE_OPENAI_API_VERSION =
  process.env.AZURE_OPENAI_API_VERSION || "2024-05-01-preview";
const AZURE_OPENAI_DEPLOYMENT =
  process.env.AZURE_OPENAI_DEPLOYMENT || "gpt-4.1";
const AZURE_OPENAI_DRAFT_ENDPOINT =
  process.env.AZURE_OPENAI_DRAFT_ENDPOINT || AZURE_OPENAI_ENDPOINT;
const AZURE_OPENAI_DRAFT_API_VERSION =
  process.env.AZURE_OPENAI_DRAFT_API_VERSION || AZURE_OPENAI_API_VERSION;
const AZURE_OPENAI_DRAFT_DEPLOYMENT =
  process.env.AZURE_OPENAI_DRAFT_DEPLOYMENT || AZURE_OPENAI_DEPLOYMENT;
const AZURE_OPENAI_DRAFT_MAX_TOKENS = parseInt(
  process.env.AZURE_OPENAI_DRAFT_MAX_TOKENS || "4096",
  10,
);
const AZURE_OPENAI_RESEARCH_ENDPOINT = process.env.AZURE_OPENAI_RESEARCH_ENDPOINT;
const AZURE_OPENAI_RESEARCH_API_VERSION =
  process.env.AZURE_OPENAI_RESEARCH_API_VERSION || AZURE_OPENAI_API_VERSION;
const AZURE_OPENAI_RESEARCH_DEPLOYMENT =
  process.env.AZURE_OPENAI_RESEARCH_DEPLOYMENT;
const AZURE_OPENAI_RESEARCH_API_KEY =
  process.env.AZURE_OPENAI_RESEARCH_API_KEY || AZURE_OPENAI_API_KEY;

const ROOT = process.cwd();
const TRANSLATIONS_DIR = path.join(ROOT, "src", "translations");
const FR_PATH = path.join(TRANSLATIONS_DIR, "fr", "ressources.json");
const LOCALES = ["en", "de", "es", "pt"];

const BRAND_NAME = "houle";
const AUTHOR_NAME = "houle.ai";

const SERVICES = [
  "conseil en ia indépendant des éditeurs (choix entre microsoft/openai, anthropic, mistral et modèles open source)",
  "modèles open source hébergés en suisse (auto-hébergement ou cloud suisse, résidence des données, secret professionnel et médical)",
  "triage par ia: séparer les cas traitables automatiquement de ceux qui demandent un humain",
  "agents ia et automatisation de processus (courrier, factures, devis, onboarding, support)",
  "assistants privés et recherche sur documents internes (rag, contrôle des sources)",
  "microsoft 365, power platform et add-ins outlook/word (une option parmi d'autres)",
  "intégrations odoo et erp",
  "cadrage, budget, roi et formation des équipes",
];

const ARTICLE_BACKLOG = articleBacklog.loadBacklog(process.cwd());
const BACKLOG_RULES = articleBacklog.getRules(ARTICLE_BACKLOG);
const SKIP_TOPIC_ROTATION = process.env.SKIP_TOPIC_ROTATION === "1";
// Set in main() once the topic of this run is known.
let CURRENT_TOPIC = null;

function copilotRule() {
  const allowed =
    BACKLOG_RULES.allowCopilot && (!CURRENT_TOPIC || CURRENT_TOPIC.requires === "copilot");
  return allowed
    ? "- Microsoft Copilot peut être cité et comparé de façon factuelle et neutre, sans le présenter comme la solution par défaut."
    : "- Ne fais pas de Microsoft Copilot le sujet de l'article: au plus une mention factuelle si la comparaison l'exige.";
}

// Built lazily: the practitioner paragraph points at the service page of the
// topic of this run (CURRENT_TOPIC is only known once main() has selected it).
function editorialRules() {
  return EDITORIAL_RULES_BASE.concat([
    "=== STRUCTURE ET ORIGINALITÉ (OBLIGATOIRE) ===",
    ...buildStructureRules(),
    ...buildNoFabricationRules(),
    buildOriginalityRule(),
    buildPractitionerRule(CURRENT_TOPIC ? CURRENT_TOPIC.service : ""),
  ]);
}

const EDITORIAL_RULES_BASE = [
  ...topicScope.SCOPE_PROMPT_LINES,
  "=== POSITIONNEMENT (OBLIGATOIRE) ===",
  "- houle est un cabinet de conseil en IA indépendant des éditeurs, basé à Genève. Ne le présente jamais comme un partenaire ou revendeur d'un éditeur en particulier.",
  "- Reste neutre entre Microsoft/OpenAI, Anthropic, Mistral et les modèles open source (Llama, Mistral, Qwen, Gemma…). Les angles open source et hébergement en Suisse (auto-hébergé ou cloud suisse) sont bienvenus quand ils servent le lecteur.",
  "- Microsoft 365 est une option parmi d'autres, pas le cadre de l'article (sauf si le sujet imposé porte dessus).",
  "- Lecteur visé: dirigeant ou responsable métier d'une PME, fiduciaire, étude d'avocats, family office ou institution en Suisse romande, qui évalue un projet et un prestataire. Écris pour l'aider à décider, pas pour un public d'ingénieurs ni de juristes.",
  "=== EXEMPLES ET CHIFFRES (OBLIGATOIRE) ===",
  "- Tout exemple d'entreprise est un scénario illustratif, annoncé comme tel. N'invente jamais de client nommé, de témoignage, de citation, d'anecdote ni d'observation de terrain.",
  "- N'invente aucune statistique. Un chiffre est soit tiré d'une référence fournie (source citée), soit un seuil légal, soit une hypothèse de calcul présentée explicitement (« Exemple fictif: … »).",
  "- Ne promets ni prix ni gain garanti au nom de houle.",
];

function buildTopicBrief(topic) {
  if (!topic) return [];
  const cat = ARTICLE_BACKLOG.categories.find((c) => c.id === topic.category);
  const kw = (topic.keywords && topic.keywords.fr) || [];
  const capped = Object.keys(BACKLOG_RULES.cappedCategories || {});
  const lines = [
    "=== SUJET IMPOSÉ (NON NÉGOCIABLE) ===",
    `Sujet: "${topic.title}"`,
    `Angle: ${topic.angle}`,
    `Famille éditoriale: ${cat ? cat.label : topic.category}`,
    `Intention de recherche: ${topic.intent} (${
      topic.intent === "informational"
        ? "expliquer clairement, puis montrer comment passer à l'action"
        : "le lecteur compare des options ou cherche un prestataire: critères, étapes, coûts, erreurs à éviter"
    })`,
    `Mot-clé principal: ${kw[0] || topic.title}`,
    kw.length > 1 ? `Mots-clés secondaires: ${kw.slice(1).join(", ")}` : "",
    Array.isArray(topic.relatedQueries) && topic.relatedQueries.length
      ? `Requêtes associées (à reprendre seulement si elles collent au sujet): ${topic.relatedQueries.join(", ")}`
      : "",
    `Slug suggéré: ${topic.id}`,
    "Le titre peut être reformulé mais le sujet, l'angle et le mot-clé principal sont imposés. N'en choisis pas un autre.",
    "Termine l'article par la section « Comment houle intervient » (voir PARAGRAPHE PRATICIEN), sans URL (le lien vers la page de service et le contact est ajouté automatiquement).",
  ];
  if (topic.category === "ai-triage") {
    lines.push(
      "Structure attendue pour un sujet de triage: volume et types de cas, règles et seuil de confiance, ce qui part en traitement automatique, ce qui revient à un humain, contrôle par échantillonnage, piste d'audit, coût d'une erreur.",
    );
  }
  if (!capped.includes(topic.category)) {
    lines.push(
      "INTERDIT: en faire un article sur la politique d'usage de l'IA, une charte, la gouvernance ou la conformité (thèmes déjà sur-traités). La conformité tient en une courte section au plus.",
    );
  }
  return lines.filter(Boolean);
}

const TOPIC_KEYWORDS = [
  {
    topic: "private-ai",
    label: "IA privée et protection des données",
    patterns: [
      /ia\s*priv[ée]e/i,
      /donn[ée]es?\s*sensibles/i,
      /confidentialit[ée]/i,
      /\bnlpd\b/i,
      /\brgpd\b/i,
      /protection\s+des\s+donn[ée]es/i,
      /d(?:p|pi)a/i,
      /registre\s+des\s+traitements/i,
      /anonymis/i,
      /pseudonymis/i,
      /on-?prem/i,
      /souverainet[ée]\s+num[ée]rique/i,
    ],
  },
  {
    topic: "microsoft-365",
    label: "Microsoft 365 et add-ins",
    patterns: [
      /microsoft\s*365/i,
      /\bm365\b/i,
      /\boutlook\b/i,
      /\bteams\b/i,
      /add-?in/i,
      /office\.js/i,
      /copilot\s+(pour|for)\s+(microsoft|m365|office|word|excel)/i,
      /sharepoint\s+(ia|ai|search|index)/i,
    ],
  },
  {
    topic: "automation",
    label: "Automatisation et workflows IA",
    patterns: [
      /power\s*automate/i,
      /power\s*apps/i,
      /power\s*platform/i,
      /workflow.*ia/i,
      /ia.*workflow/i,
      /automatis.*workflow/i,
      /workflow.*automatis/i,
      /\brpa\b/i,
      /no-?code.*ia/i,
      /low-?code.*ia/i,
    ],
  },
  {
    topic: "rag-architecture",
    label: "RAG, embeddings et architecture IA",
    patterns: [
      /\brag\b/i,
      /retrieval/i,
      /vector/i,
      /embedding/i,
      /fine-?tuning/i,
      /guardrail/i,
      /hallucin/i,
      /chunking/i,
      /re-?rank/i,
      /index.*s[ée]mantique/i,
    ],
  },
  {
    topic: "prompt-engineering",
    label: "Prompt engineering et qualité LLM",
    patterns: [
      /prompt\s*engineering/i,
      /system\s*prompt/i,
      /chain[- ]of[- ]thought/i,
      /few[- ]shot/i,
      /zero[- ]shot/i,
      /\bllm\b.*qualit/i,
      /qualit.*\bllm\b/i,
      /\bllm\b.*[ée]valua/i,
      /[ée]valua.*\bllm\b/i,
      /jeux?\s+de\s+tests?\s+(?:ia|llm|prompt)/i,
      /scoring.*(?:ia|llm)/i,
    ],
  },
  {
    topic: "cloud-infra",
    label: "Infrastructure cloud et Azure AI",
    patterns: [
      /azure\s*open\s*ai/i,
      /azure\s*ai/i,
      /azure\s*cognitive/i,
      /\brbac\b/i,
      /infrastructure.*(?:ia|ai|cloud)/i,
      /(?:ia|ai|cloud).*infrastructure/i,
      /\baks\b/i,
      /conteneur.*(?:ia|ai)/i,
      /(?:ia|ai).*conteneur/i,
      /api\s*management/i,
      /\bgpu\b/i,
    ],
  },
  {
    topic: "governance",
    label: "Gouvernance et politique IA",
    patterns: [
      /gouvernance\s*(?:ia|ai|donn)/i,
      /politique\s*(?:ia|ai|usage)/i,
      /charte\s*(?:ia|ai)/i,
      /comit[ée]\s*(?:ia|ai|[ée]thique)/i,
      /[ée]thique\s*(?:ia|ai)/i,
      /regulat.*(?:ia|ai)/i,
      /(?:ia|ai).*regulat/i,
      /ai\s*act/i,
      /usage\s*responsable/i,
    ],
  },
  {
    topic: "adoption-roi",
    label: "Adoption IA et ROI",
    patterns: [
      /adoption\s*(?:ia|ai)/i,
      /(?:ia|ai)\s*adoption/i,
      /\broi\b.*(?:ia|ai)/i,
      /(?:ia|ai).*\broi\b/i,
      /conduite\s+du\s+changement/i,
      /change\s*management/i,
      /transformation\s*(?:num[ée]rique|digitale)/i,
      /feuille\s+de\s+route\s+(?:ia|ai)/i,
      /strat[ée]gie\s+(?:ia|ai)/i,
    ],
  },
  {
    topic: "copilot",
    label: "Copilot, assistants et agents IA",
    patterns: [
      /\bcopilot\b/i,
      /assistant\s*(?:ia|ai|virtuel|intelligent)/i,
      /(?:ia|ai)\s*assistant/i,
      /agent\s*(?:ia|ai|intelligent|autonome)/i,
      /(?:ia|ai)\s*agent/i,
      /chatbot/i,
      /multi[- ]agent/i,
      /\bagentic\b/i,
    ],
  },
  {
    topic: "data-analytics",
    label: "IA pour l'analyse de données et BI",
    patterns: [
      /power\s*bi/i,
      /tableau\s+de\s+bord/i,
      /business\s*intelligence/i,
      /\bbi\b.*(?:ia|ai)/i,
      /(?:ia|ai).*\bbi\b/i,
      /analyse\s+(?:donn[ée]es|pr[ée]dictive)/i,
      /pr[ée]di[ct].*(?:ia|ai|analytics)/i,
      /data\s*(?:lake|warehouse|pipeline)/i,
      /machine\s*learning/i,
      /\bml\b.*(?:mod[eè]l|pipeline|deploy)/i,
    ],
  },
  {
    topic: "cybersecurity-ai",
    label: "Cybersécurité et IA",
    patterns: [
      /cybers[ée]cu/i,
      /s[ée]curit[ée]\s*(?:ia|ai|informatique)/i,
      /(?:ia|ai).*s[ée]curit[ée]/i,
      /d[ée]tection\s*(?:menace|intrusion|anomalie)/i,
      /menace.*(?:ia|ai)/i,
      /soc\b.*(?:ia|ai)/i,
      /zero\s*trust/i,
      /phishing.*(?:ia|ai)/i,
      /(?:ia|ai).*phishing/i,
    ],
  },
  {
    topic: "sector-use-cases",
    label: "Cas d'usage sectoriels (santé, finance, industrie, RH)",
    patterns: [
      /cas\s+d['']usage/i,
      /sant[ée].*(?:ia|ai)/i,
      /(?:ia|ai).*sant[ée]/i,
      /finance.*(?:ia|ai)/i,
      /(?:ia|ai).*finance/i,
      /industri.*(?:ia|ai|4\.0)/i,
      /(?:ia|ai).*industri/i,
      /\brh\b.*(?:ia|ai)/i,
      /(?:ia|ai).*\brh\b/i,
      /logistique.*(?:ia|ai)/i,
      /(?:ia|ai).*logistique/i,
      /juridique.*(?:ia|ai)/i,
      /(?:ia|ai).*juridique/i,
    ],
  },
  {
    topic: "general",
    label: "Général",
    patterns: [/.*/],
  },
];

function loadJSON(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function saveJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function isoDateToday() {
  const forced = process.env.FORCE_DATE;
  if (forced && /^\d{4}-\d{2}-\d{2}$/.test(forced)) return forced;
  return new Date().toISOString().slice(0, 10);
}

function hasUnnecessaryCaps(input) {
  if (!input || typeof input !== "string") return false;
  const tokens = input.split(/\s+/);
  for (const token of tokens) {
    if (!token) continue;
    const letters = token.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "");
    if (letters.length <= 3) continue;
    const upper = letters.toUpperCase();
    if (letters === upper) {
      return true;
    }
  }
  return false;
}

/**
 * Detects untranslated payloads by comparing title, description and content
 * against the canonical article.
 */
function isDuplicateTranslation(localized, canonical) {
  if (!localized || !canonical) return false;
  const sameTitle = (localized.title || "") === (canonical.title || "");
  const sameDesc =
    (localized.description || "") === (canonical.description || "");
  const sameContent = (localized.content || "") === (canonical.content || "");
  return sameTitle && sameDesc && sameContent;
}

function detectTopic(article) {
  if (!article) return "general";
  const base = `${article.slug || ""} ${article.title || ""} ${
    article.description || ""
  }`.toLowerCase();
  for (const entry of TOPIC_KEYWORDS) {
    if (entry.patterns.some((rx) => rx.test(base))) {
      return entry.topic;
    }
  }
  return "general";
}

function describeTopic(topic) {
  const entry = TOPIC_KEYWORDS.find((t) => t.topic === topic);
  return entry ? entry.label : "Thème général";
}

function normalizeBrandCaseInText(input) {
  if (typeof input !== "string" || !input) return input;
  // Keep brand usage consistent with site conventions: "houle" lowercase.
  return input
    .replace(/\bHoule\.ai\b/g, "houle.ai")
    .replace(/\bHoule\b/g, BRAND_NAME);
}

function normalizeBrandCaseInArticle(article, locale = "fr") {
  if (!article || typeof article !== "object") return;
  // Product names, places and acronyms keep their standard casing
  // (Microsoft, SharePoint, IA, Genève…): see scripts/lib/brandCasing.js.
  if (typeof article.title === "string") article.title = fixCasing(normalizeBrandCaseInText(article.title), locale);
  if (typeof article.description === "string")
    article.description = fixCasing(normalizeBrandCaseInText(article.description), locale);
  if (typeof article.content === "string") article.content = normalizeBrandCaseInText(article.content);
}

function assertNoForbiddenTermsInText(text, where = "text") {
  // No-op: brand-specific term blocking was removed.
  // Content validation is handled by the forbidden business topics checker below.
}

function assertNoForbiddenTermsInArticle(article, where = "article") {
  if (!article || typeof article !== "object") return;
  assertNoForbiddenTermsInText(article.title || "", `${where}.title`);
  assertNoForbiddenTermsInText(article.description || "", `${where}.description`);
  assertNoForbiddenTermsInText(article.content || "", `${where}.content`);
}

/**
 * Validates that an article is AI/technology-related and not about general
 * business topics like accounting, VAT, or fiduciary services.
 * 
 * This validation ensures houle.ai content stays focused on AI and Microsoft 365
 * solutions, not general business services (which are offered by ark-fid.ch).
 * 
 * @param {Object} article - The article to validate (must have slug, title, description)
 * @param {string} where - Context string for error messages
 * @throws {Error} If article appears to be about forbidden non-AI business topics
 */
function assertAIRelatedTopic(article, where = "article") {
  if (!article || typeof article !== "object") return;

  // Hard editorial scope gate (fiduciary topics belong to ark-fid.ch).
  const scope = topicScope.checkTopicScope({ title: article.title, slug: article.slug });
  if (!scope.ok) {
    const err = new Error(
      `Article hors périmètre détecté dans ${where}: ${scope.reason}. Slug: "${article.slug}", Titre: "${article.title}"`,
    );
    err.code = "OFF_TOPIC_ARTICLE";
    err.slug = article.slug;
    err.title = article.title;
    throw err;
  }

  // Combine slug, title, and description for analysis
  const textToCheck = `${article.slug || ""} ${article.title || ""} ${article.description || ""}`.toLowerCase();

  // Define forbidden business terms (Swiss business topics unrelated to AI)
  const forbiddenTerms = [
    // Accounting & bookkeeping (without AI context)
    { pattern: /\bcomptabilit[ée]\b/i, label: "comptabilité", aiContext: /(ia|ai|intelligence artificielle|automatiser|automatisation|gpt|llm|assistant)/i },
    { pattern: /\btenue\s+de\s+livres?\b/i, label: "tenue de livres", aiContext: /(ia|ai|intelligence artificielle|automatiser|automatisation|gpt|llm)/i },
    { pattern: /\bcomptable\b/i, label: "comptable", aiContext: /(ia|ai|intelligence artificielle|automatiser|automatisation|assistant|gpt|llm)/i },
    
    // VAT/TVA (without AI context)
    { pattern: /\btva\b/i, label: "TVA", aiContext: /(ia|ai|intelligence artificielle|automatiser|automatisation|gpt|llm|assistant)/i },
    { pattern: /\btaxe\s+sur\s+la\s+valeur\s+ajout[ée]e\b/i, label: "taxe sur la valeur ajoutée", aiContext: /(ia|ai|intelligence artificielle|automatiser)/i },
    { pattern: /\bd[ée]claration\s+de\s+tva\b/i, label: "déclaration de TVA", aiContext: /(ia|ai|automatiser|automatisation)/i },
    
    // Fiduciary services (without AI context)
    { pattern: /\bfiduciaire\b/i, label: "fiduciaire", aiContext: /(ia|ai|intelligence artificielle|microsoft\s*365|automatisation|add-in|assistant)/i },
    { pattern: /\bservices\s+fiduciaires\b/i, label: "services fiduciaires", aiContext: /(ia|ai|automatisation)/i },
    
    // Payroll & social insurance (without AI context)
    { pattern: /\bsalaires?\b/i, label: "salaire", aiContext: /(ia|ai|intelligence artificielle|automatiser|automatisation|gpt|llm)/i },
    { pattern: /\bpaie\b/i, label: "paie", aiContext: /(ia|ai|intelligence artificielle|automatiser|automatisation|gpt|llm)/i },
    { pattern: /\bavs\b/i, label: "AVS", aiContext: /(ia|ai|intelligence artificielle|automatiser|automatisation)/i },
    { pattern: /\blaa\b/i, label: "LAA", aiContext: /(ia|ai|intelligence artificielle|automatiser|automatisation)/i },
    { pattern: /\blpp\b/i, label: "LPP", aiContext: /(ia|ai|intelligence artificielle|automatiser|automatisation)/i },
    { pattern: /\bassurances?\s+sociales?\b/i, label: "assurances sociales", aiContext: /(ia|ai|automatiser|automatisation)/i },
    
    // Corporate structure (without AI/tech context)
    { pattern: /\bcr[ée]ation\s+d'entreprise\b/i, label: "création d'entreprise", aiContext: /(ia|ai|microsoft|saas|cloud|technologie)/i },
    { pattern: /\bdomiciliation\b/i, label: "domiciliation", aiContext: /(cloud|azure|infrastructure)/i },
    
    // Generic legal/tax (without AI context)
    { pattern: /\bconseils?\s+fiscaux?\b/i, label: "conseil fiscal", aiContext: /(ia|ai|automatisation|technologie)/i },
    { pattern: /\bconseils?\s+juridiques?\b/i, label: "conseil juridique", aiContext: /(ia|ai|technologie|conformit[ée]\s+ia|nlpd|rgpd.*ia)/i },
    { pattern: /\boptimisation\s+fiscale\b/i, label: "optimisation fiscale", aiContext: /(ia|ai|automatisation)/i },
  ];

  // Check each forbidden term
  for (const term of forbiddenTerms) {
    if (term.pattern.test(textToCheck)) {
      // Term found - check if it's in an AI/tech context
      if (!term.aiContext.test(textToCheck)) {
        const err = new Error(
          `Article hors sujet détecté dans ${where}: le terme "${term.label}" est présent sans contexte IA/technologie. ` +
          `houle.ai est un cabinet de conseil et d'intégration IA indépendant, pas un prestataire de services d'affaires généraux. ` +
          `Si l'article concerne l'automatisation IA de processus ${term.label}, assurez-vous que le contexte IA est clair dans le slug, titre et description.`
        );
        err.code = "OFF_TOPIC_ARTICLE";
        err.forbiddenTerm = term.label;
        err.slug = article.slug;
        err.title = article.title;
        throw err;
      }
    }
  }

  // Additional check: ensure at least SOME AI/tech related terms are present
  const aiTechTerms = /(ia|ai|intelligence artificielle|microsoft\s*365|m365|outlook|word|teams|add-in|gpt|llm|openai|azure|automatisation|assistant|rag|vector|embedding|prompt|mod[eè]les?|open[- ]source|mistral|llama|agent|tri(er|age)?)/i;
  if (!aiTechTerms.test(textToCheck)) {
    const err = new Error(
      `Article potentiellement hors sujet dans ${where}: aucun terme lié à l'IA ou à l'automatisation détecté. ` +
      `Les articles de houle.ai portent sur l'IA, ses modèles et son intégration. ` +
      `Slug: "${article.slug}", Titre: "${article.title}"`
    );
    err.code = "MISSING_AI_CONTEXT";
    err.slug = article.slug;
    err.title = article.title;
    throw err;
  }
}

function getLastArticle(frData) {
  const articles = Array.isArray(frData?.Articles) ? frData.Articles : [];
  if (!articles.length) return null;
  const sorted = [...articles].sort((a, b) =>
    (a.date || "").localeCompare(b.date || ""),
  );
  return sorted[sorted.length - 1];
}

/**
 * Analyze recent topic distribution and suggest underrepresented topics.
 * This ensures we don't keep writing about the same topics repeatedly.
 */
function analyzeRecentTopics(frData, recentCount = 15) {
  const articles = Array.isArray(frData?.Articles) ? frData.Articles : [];
  const sorted = [...articles].sort((a, b) =>
    (b.date || "").localeCompare(a.date || ""),
  );
  const recent = sorted.slice(0, recentCount);

  // Count topics in recent articles
  const topicCounts = {};
  for (const topic of TOPIC_KEYWORDS) {
    topicCounts[topic.topic] = 0;
  }
  topicCounts["general"] = 0;

  for (const article of recent) {
    const topic = detectTopic(article);
    topicCounts[topic] = (topicCounts[topic] || 0) + 1;
  }

  // Find overrepresented topics (more than 2 articles in last 15)
  const overrepresented = [];
  for (const [topic, count] of Object.entries(topicCounts)) {
    if (count >= 2 && topic !== "general") {
      overrepresented.push({ topic, count, label: describeTopic(topic) });
    }
  }

  // Find underrepresented topics (0-1 articles in last 15)
  const underrepresented = TOPIC_KEYWORDS.filter(
    (t) => (topicCounts[t.topic] || 0) <= 1,
  ).map((t) => t.label);

  // Get last 3 topics to avoid immediate repetition (with 12 categories, 3 is sufficient)
  const lastThreeTopics = recent.slice(0, 3).map((a) => detectTopic(a));

  return {
    topicCounts,
    overrepresented,
    underrepresented,
    lastFiveTopics: lastThreeTopics,
    avoidTopics: [...new Set(lastThreeTopics.filter((t) => t !== "general"))],
  };
}

/**
 * Compute suggested topic labels for the AI prompt, always returning at least
 * one positive suggestion even when all categories are saturated.
 *
 * @param {string[]} underrepresented - Labels of underrepresented topics from analyzeRecentTopics
 * @param {string[]} avoidTopics - Topic keys to soft-avoid (e.g. last-5 topics)
 * @param {string[]} blockedCategories - Topic keys strictly blocked for this retry
 * @returns {string[]} List of topic labels to include as positive suggestions
 */
function computeSuggestedTopics(underrepresented, avoidTopics, blockedCategories) {
  if (underrepresented.length > 0) return underrepresented.slice(0, 4);

  // All topics are saturated – provide fallback suggestions so the AI always has
  // a concrete positive target rather than only "avoid everything" guidance.
  const allBlocked = new Set([...avoidTopics, ...blockedCategories]);
  const fallback = TOPIC_KEYWORDS
    .filter((t) => t.topic !== "general" && !allBlocked.has(t.topic))
    .map((t) => t.label);
  if (fallback.length > 0) return fallback.slice(0, 4);

  // Last resort: suggest categories not in the strict per-retry block list
  return TOPIC_KEYWORDS
    .filter((t) => t.topic !== "general" && !blockedCategories.includes(t.topic))
    .map((t) => t.label)
    .slice(0, 3);
}

function buildSystemPrompt(frJson, trendData = null) {
  const today = isoDateToday();
  const twelveMonthsAgo = (() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 12);
    return d.toISOString().slice(0, 10);
  })();
  const lastArticle = getLastArticle(frJson);
  const lastTopic = detectTopic(lastArticle);
  const minWords = parseInt(process.env.SEO_MIN_WORDS || "800", 10);
  const maxWords = parseInt(process.env.SEO_MAX_WORDS || "2500", 10);
  const lengthGuidance = process.env.SEO_MIN_WORDS
    ? `- Longueur MINIMALE: ${minWords} mots (objectif ${minWords} à ${Math.max(minWords, maxWords)}). Atteins-la par la substance du sujet (arbitrages, étapes, points de vigilance), pas par du remplissage.`
    : "- Article format pratique (800 à 1500 mots), structuré selon le sujet.";
  const longFormRequirements = [];
  const recentSlugs = (Array.isArray(frJson.Articles) ? frJson.Articles : [])
    .slice(-12)
    .map((a) => a.slug)
    .filter(Boolean);

  // Analyze topic distribution for better variety
  const topicAnalysis = analyzeRecentTopics(frJson, 15);

  // Build topic guidance based on analysis
  const blockedCategories = Array.isArray(trendData?.blockedCategories) ? trendData.blockedCategories : [];
  const avoidTopicsLabels = [...new Set([...topicAnalysis.avoidTopics, ...blockedCategories])].map(describeTopic);
  const suggestedTopics = computeSuggestedTopics(
    topicAnalysis.underrepresented,
    topicAnalysis.avoidTopics,
    blockedCategories,
  );

  const topicNote = lastArticle
    ? `Dernier article publié le ${lastArticle.date}: "${
        lastArticle.title
      }". Thème identifié: ${describeTopic(
        lastTopic,
      )}. Choisis un nouveau sujet CLAIREMENT DIFFÉRENT pour maintenir l'alternance éditoriale.`
    : "Aucun article récent identifié. Choisis un sujet à forte valeur pour dirigeants PME genevois.";

  // Build topic diversity guidance
  const diversityGuidance = [];
  if (avoidTopicsLabels.length > 0) {
    diversityGuidance.push(
      `⚠️ THÈMES À ÉVITER (traités récemment dans les 5 derniers articles): ${avoidTopicsLabels.join(", ")}.`,
    );
  }
  if (suggestedTopics.length > 0) {
    diversityGuidance.push(
      `✅ THÈMES SUGGÉRÉS (peu couverts récemment, à privilégier): ${suggestedTopics.join(", ")}.`,
    );
  }
  if (topicAnalysis.overrepresented.length > 0) {
    const overLabels = topicAnalysis.overrepresented.map(
      (t) => `${t.label} (${t.count} articles)`,
    );
    diversityGuidance.push(
      `📊 Thèmes surreprésentés (éviter absolument): ${overLabels.join(", ")}.`,
    );
  }

  // Build trend-based keyword guidance
  const trendGuidance = [];
  if (trendData && trendData.selectedTopic) {
    const { suggestedTopic, keywords, outline, category } =
      trendData.selectedTopic;
    trendGuidance.push(
      "",
      "=== SIGNAUX TENDANCE SEO (à intégrer si pertinent) ===",
      `📈 Sujet suggéré par tendance: "${suggestedTopic}"`,
      `🔑 Mots-clés SEO cibles: ${keywords.join(", ")}`,
    );
    if (outline && outline.length > 0) {
      trendGuidance.push(`📋 Plan suggéré: ${outline.join(" → ")}`);
    }
    if (category) {
      trendGuidance.push(`📁 Catégorie thématique: ${category}`);
    }
    if (trendData.usedFallback) {
      trendGuidance.push(
        "ℹ️ (Sujet basé sur liste evergreen - tendances indisponibles)",
      );
    }
    trendGuidance.push(
      "",
      "⚠️ IMPORTANT: Intègre ces mots-clés naturellement dans le titre, la description et le contenu pour optimiser le SEO.",
      "⚠️ Le sujet suggéré est une indication, adapte-le selon nos services IA et Microsoft 365.",
    );
  }

  return [
    `Tu es un assistant éditorial SEO expert pour ${BRAND_NAME}.ai (Suisse).`,
    `Date actuelle: ${today}. Privilégie des sources publiées ou mises à jour entre ${twelveMonthsAgo} et ${today}. Les sources officielles et techniques stables (fedlex.admin.ch, edoeb.admin.ch, ch.ch, nist.gov, learn.microsoft.com, azure.microsoft.com) peuvent être plus anciennes si elles restent valables.`,
    topicNote,
    "",
    ...(CURRENT_TOPIC
      ? buildTopicBrief(CURRENT_TOPIC)
      : ["=== DIVERSITÉ THÉMATIQUE (CRITIQUE) ===", ...diversityGuidance, ...trendGuidance]),
    "",
    ...editorialRules(),
    "",
    "Objectif: proposer EXACTEMENT 1 nouvel article (section « Articles ») en français, utile pour des dirigeants et responsables métier en Suisse qui évaluent un projet d'IA.",
    "",
    "Contraintes impératives:",
    "- FOCUS sur du concret: arbitrages, étapes de mise en œuvre, erreurs fréquentes et correctifs quand le sujet les justifie; aucun ordre de grandeur ni chiffre sans source.",
    copilotRule(),
    `- La marque doit être en minuscules: écris toujours \"${BRAND_NAME}\" (jamais \"Houle\").`,
    "- Sujet cohérent avec nos services (liste ci-dessous) et différent des articles récents.",
    "- Aucun doublon de slug, ni de sujet déjà traité récemment.",
    "",
    "=== SUJETS INTERDITS (CRITIQUE - NE JAMAIS ÉCRIRE SUR CES THÈMES) ===",
    "❌ INTERDIT: Comptabilité générale, tenue de livres, services comptables (sauf si explicitement lié à l'automatisation IA de la comptabilité)",
    "❌ INTERDIT: TVA / déclaration de TVA / compliance TVA (sauf si explicitement lié à l'automatisation IA des processus TVA)",
    "❌ INTERDIT: Services fiduciaires généraux non liés à l'IA ou à Microsoft 365",
    "❌ INTERDIT: Gestion de la paie, calcul des salaires (sauf si explicitement lié à l'automatisation IA)",
    "❌ INTERDIT: AVS, LAA, LPP, assurances sociales suisses (sauf si explicitement dans un contexte d'automatisation IA)",
    "❌ INTERDIT: Création d'entreprise (SA, Sàrl, etc.) et structure corporative générale",
    "❌ INTERDIT: Conseils fiscaux généraux, optimisation fiscale sans lien avec l'IA",
    "❌ INTERDIT: Conseils juridiques généraux sans rapport avec l'IA, la conformité IA, ou Microsoft 365",
    "❌ INTERDIT: Domiciliation d'entreprise, audit financier traditionnel",
    "❌ INTERDIT: Réglementations commerciales suisses générales non liées à l'IA ou à la protection des données",
    "",
    "⚠️ IMPORTANT: houle.ai est focalisé sur l'IA et l'automatisation.",
    "⚠️ Les services d'affaires généraux (comptabilité, TVA, fiduciaire) sont offerts par ark-fid.ch.",
    "⚠️ Si un sujet semble proche d'un thème interdit, assure-toi qu'il est CLAIREMENT lié à l'IA ou à l'automatisation.",
    "",
    lengthGuidance,
    ...longFormRequirements,
    FAQ_RULE,
    "- Style professionnel et humain. Casse standard du français : majuscule en début de phrase et aux noms propres (Genève, Suisse, Microsoft 365, SharePoint, Power Automate, Azure), sigles en capitales (IA, PME, LPD), pas de majuscule à chaque mot du titre. Évite les tics d'écriture IA (\"Moreover\", \"Furthermore\", répétitions).",
    "- Titre de 60 caractères au plus et description de 155 caractères au plus (affichés tels quels dans les résultats de recherche), avec le mot-clé principal.",
    "- Tout le texte est en français, y compris les conseils et encadrés : aucun bloc en anglais.",
    "- Références: fournis 4 à 6 liens vérifiables (HTTP 200, pas de login), sans URL inventée.",
    "- Références: inclure au moins 1 source officielle ou institutionnelle (admin.ch, kmu.admin.ch, bfs.admin.ch, edoeb.admin.ch, nist.gov).",
    "- Références: inclure au moins 1 documentation technique d'éditeur ou de projet (learn.microsoft.com, docs.mistral.ai, huggingface.co, github.com…), sans privilégier un éditeur.",
    "- STRICT: 1 domaine = 1 lien (pas de doublons de domaine).",
    `Slugs récents à éviter: ${recentSlugs.join(", ") || "aucun"}.`,
    `Services à promouvoir: ${SERVICES.join(", ")}.`,
    "",
    "Format de sortie STRICT (application/json):",
    "{",
    '  "newArticle": {',
    '    "slug": "<slug-unique-fr>",',
    '    "title": "<titre FR>",',
    '    "description": "<description FR>",',
    '    "content": "<contenu FR complet (Markdown autorisé)>",',
    '    "faq": [ { "q": "<question FR, formulée comme une recherche>", "a": "<réponse FR, 1 à 3 phrases>" }, ... ],',
    `    "author": ${JSON.stringify(AUTHOR_NAME)},`,
    '    "date": "YYYY-MM-DD",',
    '    "references": [ { "labelKey": "Libellé FR", "url": "https://..." }, ... ]',
    "  },",
    '  "newLabels": {',
    '    "Libellé FR": "Texte à afficher (FR)"',
    "  }",
    "}",
  ].join("\n");
}

function buildTranslatePrompt(newArticle, newLabels, topic = null) {
  const keywordLines = topic && topic.keywords
    ? LOCALES.filter((l) => Array.isArray(topic.keywords[l]) && topic.keywords[l].length).map(
        (l) => `- ${l}: ${topic.keywords[l].join(", ")}`,
      )
    : [];
  return [
    "Tu es traducteur professionnel. Traduis les champs ci-dessous en conservant les structures, slugs, URLs et clés.",
    `Garde ${JSON.stringify(AUTHOR_NAME)} tel quel.`,
    `La marque doit être en minuscules: écris toujours "${BRAND_NAME}" (jamais "Houle").`,
    "Fourni uniquement le JSON demandé, sans commentaire.",
    "IMPORTANT: Chaque locale (en, de, es, pt) doit être traduite. Ne retourne jamais le texte français pour une autre langue.",
    "IMPORTANT: traduis aussi chaque question et réponse de faq (mêmes questions, même ordre).",
    "IMPORTANT: traduction complète. Conserve exactement le même nombre de sections (titres ##), tableaux, listes et questions éventuelles que la source; ne résume pas, ne supprime rien.",
    ...(keywordLines.length
      ? [
          "Mots-clés cibles par langue (à placer naturellement dans le titre, la description et au moins un sous-titre):",
          ...keywordLines,
        ]
      : []),
    "",
    "Format attendu:",
    "{",
    '  "en": { "Article": { "title": "...", "description": "...", "content": "...", "faq": [ { "q": "...", "a": "..." } ] }, "labels": { "Libellé FR": "English label" } },',
    '  "de": { "Article": { ... }, "labels": { ... } },',
    '  "es": { "Article": { ... }, "labels": { ... } },',
    '  "pt": { "Article": { ... }, "labels": { ... } }',
    "}",
    "",
    "Entrée source:",
    JSON.stringify({ newArticle, newLabels }, null, 2),
  ].join("\n");
}

function buildResearchPrompt(frJson, trendData, seoSuggestions) {
  const today = isoDateToday();
  const twelveMonthsAgo = (() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 12);
    return d.toISOString().slice(0, 10);
  })();

  const topicAnalysis = analyzeRecentTopics(frJson, 15);
  const blockedCategories = Array.isArray(trendData?.blockedCategories) ? trendData.blockedCategories : [];
  const avoidTopicsLabels = [...new Set([...topicAnalysis.avoidTopics, ...blockedCategories])].map(describeTopic);
  const suggestedTopics = computeSuggestedTopics(
    topicAnalysis.underrepresented,
    topicAnalysis.avoidTopics,
    blockedCategories,
  );

  const recentSlugs = (Array.isArray(frJson.Articles) ? frJson.Articles : [])
    .slice(-12)
    .map((a) => a.slug)
    .filter(Boolean);

  const minWords = parseInt(process.env.SEO_MIN_WORDS || "1200", 10);
  const maxWords = parseInt(process.env.SEO_MAX_WORDS || "2500", 10);

  const trendGuidance = [];
  if (trendData && trendData.selectedTopic) {
    const { suggestedTopic, keywords, outline, category } =
      trendData.selectedTopic;
    trendGuidance.push(
      "",
      "=== SIGNAUX TENDANCE SEO (à intégrer si pertinent) ===",
      `📈 Sujet suggéré par tendance: "${suggestedTopic}"`,
      `🔑 Mots-clés SEO cibles: ${Array.isArray(keywords) ? keywords.join(", ") : ""}`,
    );
    if (outline && outline.length > 0) {
      trendGuidance.push(`📋 Plan suggéré: ${outline.join(" → ")}`);
    }
    if (category) {
      trendGuidance.push(`📁 Catégorie thématique: ${category}`);
    }
  }

  return [
    `Tu es un stratège SEO + chercheur web pour ${BRAND_NAME}.ai (Suisse).`,
    `Date actuelle: ${today}. Privilégie des sources publiées ou mises à jour entre ${twelveMonthsAgo} et ${today}. Les sources stables (fedlex.admin.ch, edoeb.admin.ch, ch.ch, nist.gov, learn.microsoft.com, github.com) peuvent être plus anciennes si elles restent valables.`,
    "",
    ...(CURRENT_TOPIC
      ? buildTopicBrief(CURRENT_TOPIC)
      : [
          "=== DIVERSITÉ THÉMATIQUE (CRITIQUE) ===",
          avoidTopicsLabels.length
            ? `⚠️ THÈMES À ÉVITER: ${avoidTopicsLabels.join(", ")}.`
            : "",
          suggestedTopics.length
            ? `✅ THÈMES SUGGÉRÉS: ${suggestedTopics.join(", ")}.`
            : "",
          ...trendGuidance,
        ]),
    "",
    ...editorialRules(),
    "",
    "Objectif: préparer le titre, le plan et des références vérifiables pour le sujet imposé (PAS l'article complet).",
    "",
    "Contraintes:",
    "- Sujet cohérent avec nos services (liste ci-dessous) et différent des articles récents.",
    copilotRule(),
    `- La marque doit être en minuscules: écris toujours \"${BRAND_NAME}\" (jamais \"Houle\").`,
    "",
    "=== SUJETS INTERDITS (CRITIQUE - TOUS LES ARTICLES DOIVENT ÊTRE LIÉS À L'IA OU À L'AUTOMATISATION) ===",
    "❌ NE JAMAIS proposer de sujets sur: comptabilité générale, TVA/déclaration TVA, services fiduciaires, gestion de paie, AVS/LAA/LPP, création d'entreprise (SA/Sàrl), conseils fiscaux généraux, conseils juridiques généraux, domiciliation, audit financier traditionnel.",
    "❌ Ces sujets sont hors du scope de houle.ai (conseil en IA et automatisation).",
    "✅ Le sujet DOIT rester clairement lié à l'IA: modèles de langage (propriétaires ou open source), agents, triage et automatisation de processus, assistants sur documents internes, hébergement, intégrations (Microsoft 365, Odoo…).",
    "✅ Si un processus métier (ex: comptabilité) est mentionné, il DOIT être dans le contexte de son automatisation par IA.",
    "",
    `- L'article final fera ${minWords} à ${Math.max(minWords, maxWords)} mots.`,
    "- Références: fournir 6 à 10 liens vérifiables (HTTP 200, pas de login), sans URL inventée.",
    "- Références: inclure au moins 1 source officielle ou institutionnelle (admin.ch, kmu.admin.ch, bfs.admin.ch, edoeb.admin.ch, nist.gov) — 2 si le sujet est réglementaire.",
    "- Références: inclure au moins 2 documentations techniques d'éditeurs ou de projets différents (learn.microsoft.com, docs.mistral.ai, huggingface.co, github.com, docs officiels), sans privilégier un éditeur.",
    "- Références: compléter avec des sources institutionnelles (associations, standards, universités) et éventuellement médias économiques si accessible sans paywall.",
    "- STRICT: chaque référence doit provenir d'un domaine différent (1 domaine = 1 lien). Si tu donnes 8 références, ce sont 8 domaines distincts, sinon la réponse est rejetée.",
    `Slugs récents à éviter: ${recentSlugs.join(", ") || "aucun"}.`,
    `Services à promouvoir: ${SERVICES.join(", ")}.`,
    "",
    seoSuggestions?.primaryKeyword
      ? `Mot-clé principal à viser: ${seoSuggestions.primaryKeyword}`
      : "",
    "",
    "Format de sortie STRICT (application/json):",
    "{",
    '  "research": {',
    '    "slug": "<slug-unique-fr>",',
    '    "title": "<titre FR>",',
    '    "description": "<description FR>",',
    `    "category": ${JSON.stringify(CURRENT_TOPIC ? CURRENT_TOPIC.category : "general")},`,
    '    "primaryKeyword": "<mot-clé principal>",',
    '    "secondaryKeywords": ["..."],',
    '    "outline": ["H2 ...", "H2 ..."],',
    '    "references": [ { "labelKey": "Libellé FR", "url": "https://..." }, ... ]',
    "  }",
    "}",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildDraftPromptFromResearch(research, validatedReferences) {
  const minWords = parseInt(process.env.SEO_MIN_WORDS || "1200", 10);
  const maxWords = parseInt(process.env.SEO_MAX_WORDS || "2500", 10);
  return [
    `Tu es un rédacteur SEO senior pour ${BRAND_NAME}.ai (Suisse).`,
    "Rédige un article utile et concret, sans blabla.",
    "",
    `CONTRAINTE DE LONGUEUR (STRICTE): entre ${minWords} et ${Math.max(maxWords, minWords)} mots (viser ~${Math.round((minWords + Math.max(maxWords, minWords)) / 2)}).`,
    "Si tu es en dessous du minimum, approfondis la substance du sujet (arbitrages, étapes, points de vigilance). Pas de remplissage.",
    "",
    ...buildTopicBrief(CURRENT_TOPIC),
    "",
    ...editorialRules(),
    "",
    "=== FOCUS IA (OBLIGATOIRE) ===",
    "✅ L'article DOIT clairement concerner l'IA ou l'automatisation appliquée à un besoin d'entreprise.",
    "❌ NE PAS écrire sur: comptabilité générale, TVA, services fiduciaires, paie, conseils fiscaux/juridiques généraux sans lien clair avec l'IA.",
    "",
    "IMPORTANT:",
    copilotRule(),
    `- La marque doit être en minuscules: écris toujours \"${BRAND_NAME}\" (jamais \"Houle\").`,
    "- N'invente AUCUN lien ni URL.",
    "- N'inclus AUCUNE URL dans le texte (pas de http/https).",
    "- Quand tu cites une source, écris simplement (source: <labelKey>).",
    "- Utilise exactement le slug, titre et description fournis.",
    "",
    FAQ_RULE,
    "Plan indicatif (adapte-le au sujet; pas de section FAQ dans le contenu, les questions vont dans le champ faq):",
    JSON.stringify(research.outline || [], null, 2),
    "",
    "Références disponibles (ne pas modifier, ne pas ajouter):",
    JSON.stringify(validatedReferences, null, 2),
    "",
    "Format de sortie STRICT (application/json):",
    "{",
    '  "newArticle": {',
    `    "slug": ${JSON.stringify(research.slug)},`,
    `    "title": ${JSON.stringify(research.title)},`,
    `    "description": ${JSON.stringify(research.description)},`,
    '    "content": "<contenu FR complet en Markdown (sans URLs)>",',
    '    "faq": [ { "q": "<question FR, formulée comme une recherche>", "a": "<réponse FR, 1 à 3 phrases>" }, ... ],',
    `    "author": ${JSON.stringify(AUTHOR_NAME)},`,
    '    "date": "YYYY-MM-DD",',
    '    "references": [ { "labelKey": "Libellé FR", "url": "https://..." }, ... ]',
    "  },",
    '  "newLabels": {',
    '    "Libellé FR": "Texte à afficher (FR)"',
    "  }",
    "}",
  ].join("\n");
}

function buildDraftRepairPromptFromExistingArticle(article, { mode, minWords, maxWords }) {
  const targetMin = parseInt(minWords || "1200", 10) || 1200;
  const targetMax = Math.max(parseInt(maxWords || "2500", 10) || 2500, targetMin);
  const currentWords = countWords(article?.content || "");
  const action =
    mode === "expand"
      ? `Allonge le contenu pour dépasser ${targetMin} mots (objectif: milieu de la fourchette).`
      : `Raccourcis le contenu pour être sous ${targetMax} mots (objectif: milieu de la fourchette).`;

  return [
    `Tu es un rédacteur SEO senior pour ${BRAND_NAME}.ai (Suisse).`,
    action,
    "IMPORTANT:",
    "- Ne change PAS le slug, le titre, la description, l'auteur, la date.",
    "- Ne change PAS les références; garde exactement la même liste.",
    "- N'inclus AUCUNE URL dans le texte (pas de http/https).",
    copilotRule(),
    "- Exemples = scénarios illustratifs annoncés comme tels; aucun client nommé, aucune statistique inventée (chiffre sourcé ou « Exemple fictif: … » explicite).",
    "- houle est un cabinet de conseil en IA indépendant des éditeurs: reste neutre entre fournisseurs.",
    `- La marque doit être en minuscules: écris toujours \"${BRAND_NAME}\" (jamais \"Houle\").`,
    "- Conserve la structure (H2/H3) et la section « Comment houle intervient » (sans lien dedans).",
    "- Ne crée aucune anecdote, aucun cas client, aucun chiffre non sourcé.",
    `- Longueur STRICTE: ${targetMin} à ${targetMax} mots. Le texte actuel fait ~${currentWords} mots.`,
    "",
    "Voici l'article actuel (JSON):",
    JSON.stringify(
      {
        newArticle: {
          slug: article?.slug,
          title: article?.title,
          description: article?.description,
          content: article?.content,
          author: article?.author,
          date: article?.date,
          references: Array.isArray(article?.references) ? article.references : [],
        },
      },
      null,
      2,
    ),
    "",
    "Retourne STRICTEMENT un JSON de la forme:",
    "{",
    '  "newArticle": {',
    '    "slug": "...",',
    '    "title": "...",',
    '    "description": "...",',
    '    "content": "...",',
    `    "author": ${JSON.stringify(AUTHOR_NAME)},`,
    '    "date": "YYYY-MM-DD",',
    '    "references": [ { "labelKey": "...", "url": "https://..." }, ... ]',
    "  }",
    "}",
  ].join("\n");
}

function buildDraftAppendPromptFromExistingArticle(article, { minWords }) {
  const targetMin = parseInt(minWords || "1200", 10) || 1200;
  const currentWords = countWords(article?.content || "");
  const missing = Math.max(0, targetMin - currentWords);
  const safetyBuffer = 250;
  const addAtLeast = Math.max(400, missing + safetyBuffer);
  return [
    `Tu es un rédacteur SEO senior pour ${BRAND_NAME}.ai (Suisse).`,
    "Objectif: compléter l'article EXISTANT en ajoutant du contenu UTILE (pas de blabla) pour dépasser le minimum de mots.",
    "",
    `Contrainte: ajoute au moins ${addAtLeast} mots (l'article actuel est ~${currentWords} mots, minimum requis: ${targetMin}).`,
    "IMPORTANT:",
    "- Ne modifie pas le texte existant: tu ajoutes uniquement de nouvelles sections à la fin.",
    "- Ajoute les sections H2 que le sujet exige encore (H3 si utile), sans remplissage.",
    "- Tableau ou checklist uniquement s'ils apportent une information que le texte n'exprime pas mieux. Pas de section FAQ dans le contenu (les questions vivent dans le champ faq de l'article).",
    "- Aucune anecdote, aucun cas client, aucun chiffre qui ne soit pas sourcé (références de l'article) ou légal.",
    "- N'inclus AUCUNE URL dans le texte (pas de http/https).",
    copilotRule(),
    "- Exemples = scénarios illustratifs annoncés comme tels; aucun client nommé, aucune statistique inventée (chiffre sourcé ou hypothèse explicite).",
    "- houle est un cabinet de conseil en IA indépendant des éditeurs: reste neutre entre fournisseurs.",
    `- La marque doit être en minuscules: écris toujours \"${BRAND_NAME}\" (jamais \"Houle\").`,
    "- Quand tu cites une source, écris seulement (source: <labelKey>) et utilise uniquement des labelKey déjà présents dans les références de l'article.",
    "",
    "Article existant (à compléter):",
    JSON.stringify(
      {
        title: article?.title,
        description: article?.description,
        content: article?.content,
        references: Array.isArray(article?.references) ? article.references : [],
      },
      null,
      2,
    ),
    "",
    "Retourne STRICTEMENT un JSON de la forme:",
    "{",
    '  "appendContent": "<Markdown à ajouter à la fin>",',
    '  "newLabels": { "Libellé FR": "Texte à afficher (FR)" }',
    "}",
  ].join("\n");
}

function extractJsonFromText(raw) {
  if (!raw || typeof raw !== "string") {
    throw new Error("Empty Azure Agent response");
  }
  const fixBadJsonEscapes = (input) =>
    // Fix invalid escape sequences like "\_" or "\'" that frequently appear in
    // markdown-ish content inside JSON strings.
    input.replace(/\\(?!["\\/bfnrtu])/g, "\\\\");
  const fixControlCharsInStrings = (input) => {
    // JSON does not allow raw control characters inside strings (notably newlines).
    // Some models emit JSON-like text with raw newlines within quoted strings.
    let out = "";
    let inString = false;
    let escaped = false;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (!inString) {
        if (ch === "\"") inString = true;
        out += ch;
        continue;
      }

      if (escaped) {
        escaped = false;
        out += ch;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        out += ch;
        continue;
      }
      if (ch === "\"") {
        inString = false;
        out += ch;
        continue;
      }

      const code = ch.charCodeAt(0);
      if (code === 0x0a) {
        out += "\\n";
        continue;
      }
      if (code === 0x0d) {
        out += "\\r";
        continue;
      }
      if (code === 0x09) {
        out += "\\t";
        continue;
      }
      if (code < 0x20) {
        out += `\\u${code.toString(16).padStart(4, "0")}`;
        continue;
      }
      out += ch;
    }
    return out;
  };
  const fixLenientJson = (input) =>
    fixControlCharsInStrings(fixBadJsonEscapes(input));
  try {
    return JSON.parse(raw);
  } catch (error) {
    try {
      return JSON.parse(fixLenientJson(raw));
    } catch {}
    // Look for fenced code block
    const fence = raw.match(/```(?:json)?\n([\s\S]*?)```/i);
    if (fence) {
      const inner = fence[1].trim();
      try {
        return JSON.parse(inner);
      } catch {
        return JSON.parse(fixLenientJson(inner));
      }
    }
    // Fallback to first JSON object
    const firstBrace = raw.indexOf("{");
    if (firstBrace !== -1) {
      let depth = 0;
      for (let i = firstBrace; i < raw.length; i++) {
        const ch = raw[i];
        if (ch === "{") depth++;
        else if (ch === "}") {
          depth--;
          if (depth === 0) {
            const candidate = raw.slice(firstBrace, i + 1);
            try {
              return JSON.parse(candidate);
            } catch {
              return JSON.parse(fixLenientJson(candidate));
            }
          }
        }
      }
    }
    throw error;
  }
}

/**
 * Legacy Azure agents use OpenAI-style IDs that start with "asst".
 */
function isLegacyAgentId(agentIdentifier) {
  return (
    typeof agentIdentifier === "string" && agentIdentifier.startsWith("asst")
  );
}

/**
 * Build a Responses API agent_reference payload from "name" or "name:version".
 * @param {string} agentName
 * @returns {{name: string, type: string, version?: string}}
 */
function buildAgentReference(agentName) {
  if (typeof agentName !== "string" || !agentName.trim()) {
    throw new Error("AZURE_AGENT_NAME must be a non-empty string");
  }
  const trimmedName = agentName.trim();
  const [name, version] = trimmedName.split(":", 2);
  if (!name) {
    throw new Error("AZURE_AGENT_NAME must include a name");
  }
  const agent = { name, type: "agent_reference" };
  if (version) {
    agent.version = version;
  }
  return agent;
}

async function listAgentsViaRest(credential) {
  if (typeof fetch !== "function") {
    return [];
  }

  const token = await credential.getToken("https://ai.azure.com/.default");
  if (!token?.token) {
    throw new Error("Failed to obtain Azure token for ai.azure.com scope");
  }

  const baseUrl = AZURE_AGENT_ENDPOINT.replace(/\/+$/, "");
  const url = `${baseUrl}/agents?api-version=${AZURE_AGENT_RESPONSES_API_VERSION}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token.token}` },
  });

  if (!response.ok) {
    throw new Error(
      `Foundry agents REST list failed: ${response.status} ${response.statusText}`,
    );
  }

  const payload = await response.json();
  const data = Array.isArray(payload?.data) ? payload.data : [];
  return data.map((agent) => ({
    id: agent.id,
    name: (agent.name || agent.id || "").trim(),
    version: agent.versions?.latest?.version,
  }));
}

async function listAgentVersionsViaRest(credential, agentId) {
  if (typeof fetch !== "function") {
    return [];
  }

  const token = await credential.getToken("https://ai.azure.com/.default");
  if (!token?.token) {
    throw new Error("Failed to obtain Azure token for ai.azure.com scope");
  }

  const baseUrl = AZURE_AGENT_ENDPOINT.replace(/\/+$/, "");
  const encoded = encodeURIComponent(agentId);
  const url = `${baseUrl}/agents/${encoded}/versions?api-version=${AZURE_AGENT_RESPONSES_API_VERSION}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token.token}` },
  });

  if (!response.ok) {
    throw new Error(
      `Foundry agent versions REST list failed: ${response.status} ${response.statusText}`,
    );
  }

  const payload = await response.json();
  const data = Array.isArray(payload?.data) ? payload.data : [];
  return data.map((version) => ({
    id: version.id,
    name: (version.name || "").trim(),
    version: version.version,
  }));
}

const agentReferenceCache = new Map();

async function resolveAgentReference(agentName, credential) {
  if (agentReferenceCache.has(agentName)) {
    return agentReferenceCache.get(agentName);
  }

  if (typeof agentName !== "string" || !agentName.trim()) {
    throw new Error("AZURE_AGENT_NAME must be a non-empty string");
  }

  const trimmed = agentName.trim();
  const [namePart, versionPart] = trimmed.split(":", 2);
  const candidates = await listAgentsViaRest(credential);
  const idMatch = candidates.find(
    (agent) => agent.id === trimmed || agent.id === namePart,
  );
  const nameMatches = candidates.filter(
    (agent) =>
      agent.name &&
      (agent.name === namePart ||
        agent.name.toLowerCase() === namePart.toLowerCase()),
  );

  let chosen = null;
  if (versionPart) {
    const target = nameMatches[0] || idMatch;
    if (!target) {
      const available =
        candidates
          .map((c) => `${c.name || "(unnamed)"} (${c.id})`)
          .join(", ") || "(none)";
      const err = new Error(
        `Agent "${trimmed}" not found in project. Available agents: ${available}`,
      );
      err.code = "AGENT_NOT_FOUND";
      throw err;
    }
    const versions = await listAgentVersionsViaRest(
      credential,
      target.id || target.name,
    );
    const versionMatch = versions.find(
      (agent) => `${agent.version || ""}` === `${versionPart}`,
    );
    if (!versionMatch) {
      const availableVersions = versions
        .map((v) => v.version)
        .filter(Boolean)
        .map((v) => `${v}`);
      const err = new Error(
        `Agent "${namePart}" found, but version "${versionPart}" does not match available versions: ${
          availableVersions.length ? availableVersions.join(", ") : "(unknown)"
        }`,
      );
      err.code = "AGENT_VERSION_NOT_FOUND";
      throw err;
    }
    chosen = { name: target.name, version: versionMatch.version };
  }

  if (!chosen) {
    chosen = nameMatches[0] || idMatch;
  }

  if (!chosen) {
    const available =
      candidates
        .map((c) => `${c.name || "(unnamed)"} (${c.id})`)
        .join(", ") || "(none)";
    const err = new Error(
      `Agent "${trimmed}" not found in project. Available agents: ${available}`,
    );
    err.code = "AGENT_NOT_FOUND";
    throw err;
  }

  const ref = { name: chosen.name, type: "agent_reference" };
  if (versionPart) {
    ref.version = versionPart;
  } else if (chosen.version) {
    ref.version = chosen.version;
  }

  agentReferenceCache.set(agentName, ref);
  return ref;
}

function extractResponseText(response) {
  if (!response || typeof response !== "object") return "";
  if (response.output_text) return response.output_text;
  let outputText = "";
  if (response.output) {
    if (typeof response.output === "string") {
      outputText = response.output;
    } else if (Array.isArray(response.output)) {
      for (const item of response.output) {
        if (item.type === "text" && item.text) {
          outputText =
            typeof item.text === "string" ? item.text : item.text.value || "";
        } else if (item.type === "message" && item.content) {
          for (const c of item.content) {
            if (c.type === "text" && c.text) {
              outputText =
                typeof c.text === "string" ? c.text : c.text.value || "";
            } else if (c.type === "output_text" && c.text) {
              outputText = c.text;
            }
          }
        }
      }
    } else if (response.output.content) {
      for (const c of response.output.content) {
        if (c.type === "text" && c.text) {
          outputText = typeof c.text === "string" ? c.text : c.text.value || "";
        } else if (c.type === "output_text" && c.text) {
          outputText = c.text;
        }
      }
    }
  }
  if (!outputText && response.choices?.[0]?.message?.content) {
    outputText = response.choices[0].message.content;
  }
  return outputText;
}

function sleep(ms) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHeaderValue(headers, name) {
  if (!headers) return null;
  const lower = name.toLowerCase();
  if (typeof headers.get === "function") {
    return headers.get(name) || headers.get(lower) || null;
  }
  if (typeof headers === "object") {
    return headers[name] || headers[lower] || null;
  }
  return null;
}

function getRetryAfterMsFromError(error) {
  const headersCandidates = [
    error?.headers,
    error?.response?.headers,
    error?.res?.headers,
  ];
  for (const headers of headersCandidates) {
    const msRaw = getHeaderValue(headers, "x-ms-retry-after-ms");
    const ms = msRaw ? parseInt(`${msRaw}`, 10) : NaN;
    if (Number.isFinite(ms)) return Math.max(0, ms);

    const secRaw = getHeaderValue(headers, "retry-after");
    const sec = secRaw ? parseInt(`${secRaw}`, 10) : NaN;
    if (Number.isFinite(sec)) return Math.max(0, sec) * 1000;
  }
  return null;
}

function ensureHttpsUrl(input) {
  const raw = String(input || "").trim();
  if (!raw) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("//")) return `https:${raw}`;
  return `https://${raw}`;
}

function buildAzureOpenAIChatUrlFor({ endpoint, deployment, apiVersion }) {
  if (!endpoint) throw new Error("Missing Azure OpenAI endpoint");
  let url = ensureHttpsUrl(String(endpoint).trim());
  if (!url) throw new Error("Missing Azure OpenAI endpoint");
  if (!deployment) throw new Error("Missing Azure OpenAI deployment");
  if (!apiVersion) throw new Error("Missing Azure OpenAI apiVersion");

  const u = new URL(url);
  const hasDeploymentPath = /\/openai\/deployments\//.test(u.pathname);
  const hasChatCompletions = /\/chat\/completions$/.test(u.pathname);

  if (hasDeploymentPath) {
    u.pathname = u.pathname.replace(
      /(\/openai\/deployments\/)([^\/]+)/,
      `$1${deployment}`,
    );
    if (!hasChatCompletions) {
      u.pathname = `${u.pathname.replace(/\/+$/, "")}/chat/completions`;
    }
  } else {
    u.pathname = `/openai/deployments/${deployment}/chat/completions`;
  }

  if (!u.searchParams.has("api-version")) {
    u.searchParams.set("api-version", apiVersion);
  }

  return u.toString();
}

async function azureOpenAIJson(prompt, options = {}) {
  const {
    endpoint = AZURE_OPENAI_ENDPOINT,
    deployment = AZURE_OPENAI_DEPLOYMENT,
    apiVersion = AZURE_OPENAI_API_VERSION,
    apiKey = AZURE_OPENAI_API_KEY,
    temperature = 0.2,
    topP = 0.9,
    maxTokens = null,
    system = "You are a professional assistant. Output ONLY a JSON object.",
  } = options;

  if (!apiKey) {
    throw new Error("Missing AZURE_OPENAI_API_KEY");
  }
  const url = buildAzureOpenAIChatUrlFor({
    endpoint,
    deployment,
    apiVersion,
  });
  const body = {
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
    temperature,
    top_p: topP,
    response_format: { type: "json_object" },
    ...(maxTokens ? { max_tokens: maxTokens } : {}),
  };

  const maxRetries = parseInt(process.env.AZURE_OPENAI_RETRIES || "6", 10);
  const fetchTimeoutMs = parseInt(
    process.env.AZURE_OPENAI_FETCH_TIMEOUT_MS || "600000",
    10,
  ); // default 10 min — translations of long articles can exceed undici's 5 min headersTimeout
  let attempt = 0;
  while (true) {
    attempt += 1;
    let res;
    try {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), fetchTimeoutMs);
      try {
        res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-key": apiKey,
          },
          body: JSON.stringify(body),
          signal: ac.signal,
        });
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      const cause = error?.cause;
      const code = cause?.code || "";
      const isNetworkError =
        error?.name === "AbortError" ||
        code === "UND_ERR_HEADERS_TIMEOUT" ||
        code === "UND_ERR_CONNECT_TIMEOUT" ||
        code === "ECONNRESET" ||
        code === "ETIMEDOUT" ||
        code === "ENOTFOUND" ||
        /fetch failed|network|socket/i.test(error?.message || "");
      if (isNetworkError && attempt <= maxRetries) {
        const delay = Math.min(30000, 2000 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 400);
        console.warn(
          `[WARN] Azure OpenAI network error (attempt ${attempt}/${maxRetries}): ${error?.message || "unknown"}. Retrying in ${delay}ms...`,
        );
        await sleep(delay);
        continue;
      }
      const details = [];
      if (cause?.code) details.push(`code=${cause.code}`);
      if (cause?.errno) details.push(`errno=${cause.errno}`);
      if (cause?.syscall) details.push(`syscall=${cause.syscall}`);
      if (cause?.address) details.push(`address=${cause.address}`);
      if (cause?.port) details.push(`port=${cause.port}`);
      const detailSuffix = details.length ? ` (${details.join(", ")})` : "";
      throw new Error(
        `Azure OpenAI fetch failed: ${error?.message || "unknown error"}${detailSuffix}`,
      );
    }
    const text = await res.text().catch(() => "");
    if (res.ok) {
      const parsed = JSON.parse(text);
      const content = parsed?.choices?.[0]?.message?.content;
      if (!content) throw new Error("Azure OpenAI returned no content.");
      return extractJsonFromText(content);
    }
    const retryable = [408, 429, 500, 502, 503, 504];
    if (retryable.includes(res.status) && attempt <= maxRetries) {
      const retryAfterHeader = res.headers.get("retry-after");
      const retryAfterSeconds = retryAfterHeader
        ? parseInt(retryAfterHeader, 10)
        : NaN;
      const retryAfterMsHeader = res.headers.get("x-ms-retry-after-ms");
      const retryAfterMs = retryAfterMsHeader
        ? parseInt(retryAfterMsHeader, 10)
        : NaN;

      const serverDelayMs = Number.isFinite(retryAfterMs)
        ? Math.max(0, retryAfterMs)
        : Number.isFinite(retryAfterSeconds)
          ? Math.max(0, retryAfterSeconds) * 1000
          : null;
      const expBackoffMs = Math.min(30000, 2000 * Math.pow(2, attempt - 1));
      const jitterMs = Math.floor(Math.random() * 400);
      const delay = Math.max(serverDelayMs || 0, expBackoffMs + jitterMs);
      console.warn(
        `[WARN] Azure OpenAI HTTP ${res.status} (attempt ${attempt}/${maxRetries}) retrying in ${delay}ms`,
      );
      await sleep(delay);
      continue;
    }
    throw new Error(`Azure OpenAI HTTP ${res.status}: ${text.slice(0, 400)}`);
  }
}

async function azureOpenAITranslateJson(prompt) {
  return await azureOpenAIJson(prompt, {
    system: "You are a professional translator. Output ONLY a JSON object.",
    temperature: 0.2,
    topP: 0.9,
  });
}

/**
 * Resolve an agent name or ID to the internal assistant ID (asst_* format).
 * If the identifier already looks like an assistant ID, returns it directly.
 * Otherwise, lists all agents and finds the one matching by name.
 * @param {import("@azure/ai-projects").AgentsOperations | any} agentsClient
 * @param {string} agentNameOrId - Agent name or assistant ID
 * @returns {Promise<string>} The resolved assistant ID (asst_* format)
 */
async function resolveAgentId(agentsClient, agentNameOrId) {
  const debugAgent = !!process.env.DEBUG_AGENT;
  if (typeof agentNameOrId !== "string" || !agentNameOrId.trim()) {
    throw new Error("AZURE_AGENT_NAME must be a non-empty string");
  }
  const trimmed = agentNameOrId.trim();
  const [nameCandidate] = trimmed.split(":", 1);
  // If it already looks like an assistant ID, use it directly
  if (trimmed.startsWith("asst_") || trimmed.startsWith("asst-")) {
    if (debugAgent)
      console.log(`[agent] Using direct assistant ID: ${trimmed}`);
    return trimmed;
  }

  // List agents and find by name
  if (debugAgent)
    console.log(`[agent] Resolving agent name "${trimmed}" to assistant ID...`);
  const listFn =
    typeof agentsClient.list === "function"
      ? agentsClient.list.bind(agentsClient)
      : typeof agentsClient.listAgents === "function"
        ? agentsClient.listAgents.bind(agentsClient)
        : null;
  if (!listFn) {
    throw new Error("Azure agents client does not support list/listAgents");
  }
  const agentsIter = listFn();
  const candidates = [];
  for await (const agent of agentsIter) {
    if (debugAgent)
      console.log(`[agent]   found: id=${agent.id} name=${agent.name}`);
    const agentName = (agent.name || "").trim();
    if (
      agentName === trimmed ||
      agentName.toLowerCase() === trimmed.toLowerCase() ||
      agentName === nameCandidate ||
      agentName.toLowerCase() === nameCandidate.toLowerCase()
    ) {
      if (!isLegacyAgentId(agent.id)) {
        const err = new Error(
          `Agent "${trimmed}" resolved to non-legacy id "${agent.id}".`,
        );
        err.code = "AGENT_NOT_CLASSIC";
        throw err;
      }
      if (debugAgent) {
        console.log(`[agent] Resolved "${trimmed}" -> ${agent.id}`);
      }
      return agent.id;
    }
    candidates.push({ id: agent.id, name: agent.name });
  }

  const available =
    candidates.map((c) => `"${c.name}" (${c.id})`).join(", ") || "(none)";
  const err = new Error(
    `Agent with name "${trimmed}" not found. Available agents: ${available}`,
  );
  err.code = "AGENT_NOT_FOUND";
  throw err;
}

/**
 * Call an Azure AI Foundry Agent using the standard thread/run API.
 * Supports both agent names and legacy assistant IDs (asst_*).
 * @param {string} prompt - The user prompt
 * @param {Object} options - Options including agentId (agent name or ID)
 * @returns {Promise<Object>} Parsed JSON response
 */
async function azureAgentJson(prompt, { agentId = AZURE_AGENT_NAME } = {}) {
  if (!AZURE_AGENT_ENDPOINT) throw new Error("Missing AZURE_AGENT_ENDPOINT");
  if (!agentId) throw new Error("Missing AZURE_AGENT_NAME");

  const { AIProjectClient } = require("@azure/ai-projects");
  const { DefaultAzureCredential } = require("@azure/identity");
  const credential = new DefaultAzureCredential();
  const client = new AIProjectClient(AZURE_AGENT_ENDPOINT, credential);
  const debugAgent = !!process.env.DEBUG_AGENT;
  const timeoutMs = parseInt(
    process.env.AZURE_AGENT_RUN_TIMEOUT_MS || "180000",
    10,
  );

  // Resolve agent name to assistant ID if needed
  const assistantId = await resolveAgentId(client.agents, agentId);
  if (debugAgent) {
    console.log(
      `[agent] Using assistantId=${assistantId} (from input: ${agentId})`,
    );
  }

  // Create thread and send user message
  const thread = await client.agents.threads.create();
  await client.agents.messages.create(thread.id, "user", prompt);

  if (debugAgent) {
    console.log(`[agent] Created thread ${thread.id}, starting run...`);
  }

  // Create run and poll until complete, enforcing an overall timeout.
  // The poller's requestOptions.timeout only covers individual HTTP calls,
  // so we use AbortController to enforce the total wall-clock timeout.
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);

  let run;
  try {
    const poller = client.agents.runs.createAndPoll(thread.id, assistantId, {
      pollingOptions: { intervalInMs: 2000 },
    });
    run = await poller.pollUntilDone({ abortSignal: ac.signal });
  } catch (err) {
    clearTimeout(timer);
    if (ac.signal.aborted) {
      throw new Error(`Azure Agent run timeout after ${timeoutMs} ms`);
    }
    throw err;
  }
  clearTimeout(timer);

  if (debugAgent) {
    console.log(`[agent] Run completed with status: ${run.status}`);
  }

  // Retrieve assistant messages
  const messages = await client.agents.messages.list(thread.id, {
    order: "asc",
  });
  let lastAssistantText = "";
  for await (const message of messages) {
    if (message.role !== "assistant" || !Array.isArray(message.content)) {
      continue;
    }
    for (const c of message.content) {
      if (c.type === "text" && c.text && typeof c.text.value === "string") {
        lastAssistantText = c.text.value;
      }
    }
  }
  if (!lastAssistantText) {
    throw new Error("Azure Agent returned no assistant text content");
  }
  return extractJsonFromText(lastAssistantText);
}

/**
 * Call Azure AI Foundry Agent using the OpenAI Responses API with agent reference.
 * Uses direct fetch() because the OpenAI SDK's options.body replaces (not merges)
 * the params body, which would drop the "input" field when injecting "agent".
 * @param {string} prompt - The user prompt
 * @param {Object} options - Options including agentName
 * @returns {Promise<Object>} Parsed JSON response
 */
async function azureAgentResponsesApi(
  prompt,
  { agentName = AZURE_AGENT_NAME } = {},
) {
  if (!AZURE_AGENT_ENDPOINT) throw new Error("Missing AZURE_AGENT_ENDPOINT");
  if (!agentName) throw new Error("Missing AZURE_AGENT_NAME");

  const { AzureOpenAI } = require("openai");
  const apiKey = (AZURE_AGENT_API_KEY || "").trim();
  const useApiKey = !!apiKey;
  const credential = useApiKey ? null : (() => {
    const { DefaultAzureCredential } = require("@azure/identity");
    return new DefaultAzureCredential();
  })();
  const debugAgent = !!process.env.DEBUG_AGENT;

  const azureADTokenProvider = useApiKey
    ? null
    : async () => {
        const token = await credential.getToken("https://ai.azure.com/.default");
        if (!token?.token) {
          throw new Error("Failed to obtain Azure token for ai.azure.com scope");
        }
        return token.token;
      };

  const baseURL = `${AZURE_AGENT_ENDPOINT.replace(/\/+$/, "")}/openai`;
  const openAIClient = new AzureOpenAI({
    apiVersion: AZURE_AGENT_RESPONSES_API_VERSION,
    baseURL,
    ...(useApiKey
      ? { apiKey }
      : { azureADTokenProvider, apiKey: null }),
  });
  const agentRef = useApiKey
    ? buildAgentReference(agentName)
    : await resolveAgentReference(agentName, credential);

  if (debugAgent) {
    console.log(
      `[agent] Responses API (SDK) using agent=${agentRef.name}${
        agentRef.version ? `:${agentRef.version}` : ""
      }`,
    );
  }

  let response;
  let useMaxOutputTokens = AZURE_AGENT_RESPONSES_MAX_OUTPUT_TOKENS > 0;
  for (let attempt = 0; attempt <= AZURE_AGENT_RESPONSES_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      AZURE_AGENT_RESPONSES_TIMEOUT_MS,
    );
    try {
      const conversation = await openAIClient.conversations.create(
        {
          items: [{ type: "message", role: "user", content: prompt }],
        },
        { signal: controller.signal },
      );

      response = await openAIClient.responses.create(
        {
          conversation: conversation.id,
          agent: agentRef,
          ...(useMaxOutputTokens
            ? { max_output_tokens: AZURE_AGENT_RESPONSES_MAX_OUTPUT_TOKENS }
            : {}),
        },
        { signal: controller.signal },
      );

      if (
        response.status === "incomplete" &&
        response.incomplete_details?.reason === "max_output_tokens"
      ) {
        if (useMaxOutputTokens && attempt < AZURE_AGENT_RESPONSES_RETRIES) {
          useMaxOutputTokens = false;
          if (debugAgent) {
            console.log(
              "[agent] Responses API hit max_output_tokens. Retrying once without a cap...",
            );
          }
          await sleep(AZURE_AGENT_RESPONSES_BACKOFF_MS);
          response = null;
          continue;
        }
        throw new Error(
          "Responses API returned incomplete output because max_output_tokens was reached. Increase AZURE_AGENT_RESPONSES_MAX_OUTPUT_TOKENS.",
        );
      }
      break;
    } catch (error) {
      if (controller.signal.aborted) {
        if (attempt < AZURE_AGENT_RESPONSES_RETRIES) {
          if (debugAgent) {
            console.log(
              `[agent] Responses API timeout after ${AZURE_AGENT_RESPONSES_TIMEOUT_MS}ms. Retrying...`,
            );
          }
          continue;
        }
        throw new Error(
          `Responses API timeout after ${AZURE_AGENT_RESPONSES_TIMEOUT_MS}ms`,
        );
      }

      const status = error?.status || error?.statusCode;
      if (
        (status === 408 ||
          status === 429 ||
          status === 500 ||
          status === 502 ||
          status === 503 ||
          status === 504) &&
        attempt < AZURE_AGENT_RESPONSES_RETRIES
      ) {
        const baseBackoff = AZURE_AGENT_RESPONSES_BACKOFF_MS * (attempt + 1);
        const jitter =
          AZURE_AGENT_RESPONSES_BACKOFF_JITTER_MS > 0
            ? Math.floor(
                Math.random() * AZURE_AGENT_RESPONSES_BACKOFF_JITTER_MS,
              )
            : 0;
        const proposed = baseBackoff + jitter;
        const backoffMs =
          AZURE_AGENT_RESPONSES_BACKOFF_MAX_MS > 0
            ? Math.min(proposed, AZURE_AGENT_RESPONSES_BACKOFF_MAX_MS)
            : proposed;
        const retryAfterMs = getRetryAfterMsFromError(error);
        const effectiveBackoffMs = Math.max(backoffMs, retryAfterMs || 0);
        if (debugAgent) {
          console.log(
            `[agent] Responses API ${status} received. Retrying in ${effectiveBackoffMs}ms...`,
          );
        }
        await sleep(effectiveBackoffMs);
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  if (!response) {
    throw new Error("Responses API request failed without a response");
  }

  const outputText = extractResponseText(response);
  if (!outputText) {
    if (debugAgent) {
      console.log(
        "[agent] Responses API raw response:",
        JSON.stringify(response, null, 2),
      );
    }
    throw new Error("Responses API returned no output text");
  }

  return extractJsonFromText(outputText);
}

async function requestAgentJson(prompt, { agentName = AZURE_AGENT_NAME } = {}) {
  if (!agentName) throw new Error("Missing AZURE_AGENT_NAME");

  // Legacy assistant IDs (asst_*) are not allowed.
  if (isLegacyAgentId(agentName)) {
    throw new Error(
      `Legacy agent IDs are not allowed. Update AZURE_AGENT_NAME to a Foundry agent name like "web-deep-search:4".`,
    );
  }

  const isPermissionError = (error) => {
    const status = error?.status || error?.statusCode;
    if (status === 401 || status === 403) return true;
    const message = `${error?.message || ""}`.toLowerCase();
    return (
      message.includes("rbac") ||
      message.includes("access denied") ||
      message.includes("not have permissions") ||
      message.includes("permissions")
    );
  };

  const tryAgent = async () => {
    const result = await azureAgentResponsesApi(prompt, { agentName });
    if (AZURE_AGENT_RESPONSES_COOLDOWN_MS > 0) {
      await sleep(AZURE_AGENT_RESPONSES_COOLDOWN_MS);
    }
    return result;
  };

  try {
    if (AZURE_AGENT_FORCE_RESPONSES) {
      return await tryAgent();
    }
    // New Foundry agents use the Responses API by default.
    return await tryAgent();
  } catch (error) {
    if (AZURE_AGENT_FALLBACK_TO_OPENAI && isPermissionError(error)) {
      if (
        !AZURE_OPENAI_RESEARCH_ENDPOINT ||
        !AZURE_OPENAI_RESEARCH_DEPLOYMENT ||
        !AZURE_OPENAI_RESEARCH_API_KEY
      ) {
        throw error;
      }
      console.warn(
        `[agent] Permission denied (${error?.status || "unknown"}). Falling back to Azure OpenAI.`,
      );
      return await azureOpenAIJson(prompt, {
        endpoint: AZURE_OPENAI_RESEARCH_ENDPOINT,
        deployment: AZURE_OPENAI_RESEARCH_DEPLOYMENT,
        apiVersion: AZURE_OPENAI_RESEARCH_API_VERSION,
        maxTokens: Math.min(2048, AZURE_OPENAI_DRAFT_MAX_TOKENS),
        system:
          "You are an expert research assistant. Output ONLY a JSON object.",
      });
    }
    throw error;
  }
}

function ensureAzureEnv() {
  const missing = [];
  if (!AZURE_AGENT_ENDPOINT) missing.push("AZURE_AGENT_ENDPOINT");
  if (!AZURE_AGENT_NAME) missing.push("AZURE_AGENT_NAME (or AZURE_AGENT_ID)");
  if (missing.length) {
    throw new Error(
      `Missing required Azure env vars: ${missing.join(", ")}. See README.`,
    );
  }
}

function ensureOpenAIEnv() {
  const missing = [];
  if (!AZURE_OPENAI_ENDPOINT) missing.push("AZURE_OPENAI_ENDPOINT");
  if (!AZURE_OPENAI_API_KEY) missing.push("AZURE_OPENAI_API_KEY");
  if (missing.length) {
    throw new Error(
      `Missing required Azure OpenAI env vars: ${missing.join(", ")}. See README.`,
    );
  }
}

function validateNewArticle(frData, article) {
  if (!article || typeof article !== "object") {
    const err = new Error("Réponse agent invalide: newArticle manquant");
    err.code = "MISSING_ARTICLE";
    throw err;
  }

  // Blocking: no "search intent" / keyword-list block from the prompt.
  const scaffolding = articleScaffolding(article);
  if (scaffolding.length) {
    throw new Error(`Article refusé: consignes SEO recopiées (${scaffolding.slice(0, 3).join(" | ")})`);
  }

  const required = [
    "slug",
    "title",
    "description",
    "content",
    "author",
    "date",
    "references",
  ];
  for (const key of required) {
    if (
      !article[key] ||
      (Array.isArray(article[key]) && !article[key].length)
    ) {
      const err = new Error(`Champ manquant ou vide: ${key}`);
      err.code = "MISSING_FIELD";
      err.field = key;
      throw err;
    }
  }

  const slugs = new Set(
    (Array.isArray(frData.Articles) ? frData.Articles : [])
      .map((a) => a.slug)
      .filter(Boolean),
  );
  if (slugs.has(article.slug)) {
    const err = new Error(`Slug déjà existant: ${article.slug}`);
    err.code = "DUPLICATE_SLUG";
    err.slug = article.slug;
    throw err;
  }

  if (!Array.isArray(article.references) || !article.references.length) {
    const err = new Error("Au moins une référence est requise");
    err.code = "MISSING_REFERENCES";
    throw err;
  }
  for (const ref of article.references) {
    if (
      !ref ||
      typeof ref !== "object" ||
      typeof ref.labelKey !== "string" ||
      typeof ref.url !== "string"
    ) {
      const err = new Error("Référence mal formée");
      err.code = "BAD_REFERENCE";
      throw err;
    }
  }

  const minWords = parseInt(process.env.SEO_MIN_WORDS || "0", 10);
  if (minWords > 0) {
    const words = countWords(article.content || "");
    if (words < minWords) {
      const err = new Error(`Article trop court: ${words} mots (min: ${minWords})`);
      err.code = "TOO_SHORT";
      err.words = words;
      err.minWords = minWords;
      throw err;
    }
  }
  const maxWords = parseInt(process.env.SEO_MAX_WORDS || "0", 10);
  if (maxWords > 0) {
    const words = countWords(article.content || "");
    if (words > maxWords) {
      const err = new Error(`Article trop long: ${words} mots (max: ${maxWords})`);
      err.code = "TOO_LONG";
      err.words = words;
      err.maxWords = maxWords;
      throw err;
    }
  }
}

/**
 * Rotation is decided before generation by the backlog selector
 * (scripts/lib/articleBacklog.js). This guard only checks that the generated
 * title stayed on the imposed topic: no drift into a capped family
 * (regulation/policy) and no paraphrase of an existing or reserved article.
 */
function enforceTopicRotation(frData, newArticle) {
  if (!CURRENT_TOPIC || SKIP_TOPIC_ROTATION) return;
  articleBacklog.assertTopicFit({
    backlog: ARTICLE_BACKLOG,
    topic: CURRENT_TOPIC,
    article: newArticle,
    articles: Array.isArray(frData?.Articles) ? frData.Articles : [],
  });
}

function normalizeArticleDates(article) {
  const today = isoDateToday();
  // Always set publication date to "today" for newly generated content.
  article.date = today;
}

function buildRetryPrompt(basePrompt, error, frData) {
  const recentSlugs = (Array.isArray(frData.Articles) ? frData.Articles : [])
    .slice(-12)
    .map((a) => a.slug)
    .filter(Boolean);
  let hint = `⚠️ Correction requise (${error.message}). Génère un nouvel article en respectant les contraintes précédentes.`;

  if (error.code === "DUPLICATE_SLUG") {
    hint =
      `⚠️ Le slug "${error.slug}" existe déjà. Choisis un nouveau sujet et un slug unique.\n` +
      `Slugs récents à éviter: ${recentSlugs.join(", ") || "aucun"}.`;
  } else if (error.code === "TOPIC_DRIFT" || error.code === "NEAR_DUPLICATE") {
    hint = `⚠️ ${error.message}`;
  } else if (error.code === "TOO_SHORT") {
    hint = [
      `⚠️ L'article est trop court (${error.words || "?"} mots).`,
      `Vise une longueur nette de ${error.minWords || "800"}+ mots (objectif +25%).`,
      "Approfondis la substance du sujet (arbitrages, étapes, points de vigilance), sans remplissage, sans anecdote ni cas client inventé, sans chiffre non sourcé.",
    ].join(" ");
  } else if (error.code === "TOO_LONG") {
    hint = [
      `⚠️ L'article est trop long (${error.words || "?"} mots).`,
      `Réduis à ${error.maxWords || "2500"} mots max sans perdre en utilité.`,
      "Supprime les répétitions et condense les sections redondantes; garde la section « Comment houle intervient ».",
    ].join(" ");
  } else if (error.code === "MISSING_FIELD" && error.field) {
    hint = `⚠️ Le champ ${error.field} est manquant. Fournis un article complet avec ce champ rempli.`;
  }

  return `${basePrompt}\n\n${hint}`;
}

async function httpOk(
  url,
  timeoutMs = parseInt(process.env.LINK_CHECK_TIMEOUT_MS || "10000", 10),
) {
  if (OFFLINE_MODE) return true;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.status === 405 || res.status === 403) {
      const controller2 = new AbortController();
      const timeout2 = setTimeout(() => controller2.abort(), timeoutMs);
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller2.signal,
      });
      clearTimeout(timeout2);
    }
    return res.ok;
  } catch (error) {
    return false;
  }
}

/**
 * Validate and repair article references using the referenceValidator module.
 * Replaces invalid references with verified fallbacks if needed.
 * @param {Object} article - Article with references array
 * @param {string} category - Topic category for fallback selection
 */
async function repairReferences(article, category = "general") {
  if (OFFLINE_MODE) {
    console.log("[refs] Offline mode: skipping reference validation");
    return;
  }

  const validateOpts = {
    timeout: parseInt(process.env.LINK_CHECK_TIMEOUT_MS || "10000", 10),
    minBytes: parseInt(process.env.LINK_CHECK_MIN_BYTES || "600", 10),
  };

  const minCount = Math.max(2, REFERENCE_MIN_COUNT || 3);
  const maxCount = Math.max(minCount, REFERENCE_MAX_COUNT || 6);
  const minTrusted = Math.max(0, REFERENCE_MIN_TRUSTED_DOMAINS || 0);
  const trustedCount = (refs) =>
    (Array.isArray(refs) ? refs : []).filter((r) =>
      r?.url ? isTrustedDomain(r.url) : false,
    ).length;

  console.log(
    `[refs] Validating ${article.references?.length || 0} references...`,
  );

  // First, deduplicate by domain
  const dedupedRefs = deduplicateByDomain(article.references || []);
  if (dedupedRefs.length < (article.references || []).length) {
    console.log(
      `[refs] Removed ${(article.references || []).length - dedupedRefs.length} duplicate domain references`,
    );
    article.references = dedupedRefs;
  }

  // Validate all references
  const validationResult = await validateReferences(article.references, validateOpts);

  console.log(
    `[refs] Validation results: ${validationResult.stats.valid} valid, ${validationResult.stats.invalid} invalid`,
  );

  // Log rejected references
  for (const ref of validationResult.invalid) {
    const reason = ref._validation?.reason || "unknown";
    const error = ref._validation?.error || "";
    console.warn(`[refs] Rejected: ${ref.url} (${reason}: ${error})`);
  }

  // Keep only valid references (may be empty). This ensures invalid references
  // don't block regeneration/fallback logic.
  article.references = validationResult.valid.map((ref) => {
    const { _validation, ...cleanRef } = ref;
    return cleanRef;
  });

  // If we don't have enough valid references, try to regenerate
  const maxRetries = parseInt(process.env.AI_REF_RETRIES || "2", 10);
  let attempt = 0;

  while (
    (article.references.length < minCount || trustedCount(article.references) < minTrusted) &&
    attempt < maxRetries
  ) {
    attempt++;
    console.warn(
      `[refs] Need more references (have ${article.references.length}/${minCount}, trusted ${trustedCount(article.references)}/${minTrusted}). Regeneration attempt ${attempt}/${maxRetries}...`,
    );

    const regenPrompt = [
      "Certaines références générées sont inaccessibles ou invalides.",
      'Fournis UNIQUEMENT un JSON de la forme {"references": [ {"labelKey": "...", "url": "https://..."}, ... ]}.',
      "URLs acceptables: sources officielles (admin.ch, ge.ch, vd.ch, fedlex.admin.ch, bsv.admin.ch, estv.admin.ch, seco.admin.ch, finma.ch, etc.), institutions (chambres de commerce, caisses de pension), associations professionnelles, médias économiques (si accessible sans paywall).",
      `Contraintes: au moins ${minCount} références, dont au moins ${minTrusted} source(s) officielle(s).`,
      "Chaque domaine ne doit être représenté qu'une seule fois dans les références (pas de doublons de domaine).",
      `Thème de l'article: ${article.title} (slug: ${article.slug}).`,
      "Fournis au moins 5 références pour maximiser les chances après déduplication/validation.",
    ].join("\n");

    let regen;
    try {
      if (MOCK_DATA?.regenReferences?.[attempt - 1]) {
        regen = MOCK_DATA.regenReferences[attempt - 1];
      } else {
        regen = await requestAgentJson(regenPrompt, {
          agentName: AZURE_AGENT_NAME,
        });
      }
    } catch (error) {
      console.warn(`[refs] Regeneration failed: ${error.message}`);
      break;
    }

    if (regen && Array.isArray(regen.references) && regen.references.length) {
      // Validate the new references
      const newValidation = await validateReferences(regen.references, validateOpts);
      if (newValidation.valid.length > 0) {
        // Merge with existing valid references
        const existingUrls = new Set(article.references.map((r) => r.url));
        for (const ref of newValidation.valid) {
          if (!existingUrls.has(ref.url) && article.references.length < maxCount) {
            const { _validation, ...cleanRef } = ref;
            article.references.push(cleanRef);
          }
        }
      }
    } else {
      console.warn("[refs] Regeneration returned no valid references.");
      break;
    }
  }

  // If still not enough references, use verified fallbacks
  if (article.references.length < minCount || trustedCount(article.references) < minTrusted) {
    console.warn(
      `[refs] Using verified fallback references for category: ${category}`,
    );
    const fallbacks = getFallbackReferences(category);
    const existingUrls = new Set(article.references.map((r) => r.url));

    for (const fallback of fallbacks) {
      if (!existingUrls.has(fallback.url) && article.references.length < maxCount) {
        article.references.push({ ...fallback });
        existingUrls.add(fallback.url);
      }
    }
  }

  // Final deduplication
  article.references = deduplicateByDomain(article.references);

  // Final validation pass (especially important when fallbacks were used)
  const finalValidation = await validateReferences(article.references, validateOpts);
  if (finalValidation.invalid.length) {
    for (const ref of finalValidation.invalid) {
      const reason = ref._validation?.reason || "unknown";
      const error = ref._validation?.error || "";
      console.warn(`[refs] Final rejected: ${ref.url} (${reason}: ${error})`);
    }
  }
  article.references = finalValidation.valid.map((ref) => {
    const { _validation, ...cleanRef } = ref;
    return cleanRef;
  });

  // If strict validation removed too many refs, try to top-up with validated fallbacks.
  if (article.references.length < minCount || trustedCount(article.references) < minTrusted) {
    const fallbacks = getFallbackReferences(category);
    const existingUrls = new Set(article.references.map((r) => r.url));
    const candidates = fallbacks.filter((r) => r && r.url && !existingUrls.has(r.url));
    const fallbackValidation = await validateReferences(candidates, validateOpts);
    for (const ref of fallbackValidation.valid) {
      if (article.references.length >= maxCount) break;
      const { _validation, ...cleanRef } = ref;
      article.references.push(cleanRef);
    }
    article.references = deduplicateByDomain(article.references);
  }

  console.log(
    `[refs] Final reference count: ${article.references.length} (trusted: ${trustedCount(article.references)})`,
  );

  const enforceMinimums =
    process.env.REFERENCE_ENFORCE_MINIMUMS === "1" || process.env.CI === "true";
  if (
    enforceMinimums &&
    (article.references.length < minCount ||
      trustedCount(article.references) < minTrusted)
  ) {
    throw new Error(
      `[refs] Minimum references not met after repair: have ${article.references.length}/${minCount}, trusted ${trustedCount(article.references)}/${minTrusted}`,
    );
  }
}

function sanitizeContentExternalLinks(article) {
  if (!article || typeof article !== "object") return;
  if (typeof article.content !== "string" || !article.content) return;
  const allowed = new Set(
    (Array.isArray(article.references) ? article.references : [])
      .map((r) => r && typeof r.url === "string" ? r.url : "")
      .filter(Boolean),
  );

  // Remove markdown links that aren't in the validated references list.
  // Keep the link text to preserve readability.
  let content = article.content.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    (match, text, url) => (allowed.has(url) ? match : text),
  );

  // Remove bare URLs that aren't validated references.
  content = content.replace(/https?:\/\/[^\s)]+/g, (url) =>
    allowed.has(url) ? url : "",
  );

  // Collapse accidental double spaces introduced by removals.
  content = content.replace(/[ \t]{2,}/g, " ");

  article.content = content;
}

function syncContentReferencesSection(article) {
  if (!article || typeof article !== "object") return;
  if (typeof article.content !== "string" || !article.content) return;
  if (!Array.isArray(article.references) || article.references.length === 0) {
    return;
  }

  const refs = article.references
    .filter((r) => r && typeof r.url === "string" && typeof r.labelKey === "string")
    .map((r) => ({ labelKey: r.labelKey.trim(), url: r.url.trim() }))
    .filter((r) => r.labelKey && r.url);

  if (refs.length === 0) return;

  let content = article.content;
  // Match headings like:
  // - "### Références"
  // - "### **Références**"
  // - "## References utiles"
  const headingRe =
    /^#{2,3}\s*(?:\*\*)?(références?|references?)(?:\*\*)?(?:\s+.*)?$/gim;
  const indices = [];
  for (const m of content.matchAll(headingRe)) {
    if (typeof m.index === "number") indices.push(m.index);
  }
  if (indices.length) {
    // Remove any agent-generated references sections and replace with
    // a deterministic one derived from validated `article.references`.
    content = content.slice(0, indices[0]).trimEnd();
  } else {
    content = content.trimEnd();
  }

  const list = refs.map((r) => `- [${r.labelKey}](${r.url})`).join("\n");
  article.content = `${content}\n\n---\n### Références\n${list}\n`;
}

function countWords(text) {
  if (typeof text !== "string") return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function logArticleMetrics(article, label = "article") {
  if (!article) return;
  const words = countWords(article.content || "");
  const chars = typeof article.content === "string" ? article.content.length : 0;
  const refCount = Array.isArray(article.references) ? article.references.length : 0;
  console.log(`[seo] ${label} word count: ${words} (chars: ${chars})`);
  console.log(`[refs] ${label} references: ${refCount}`);
  if (refCount) {
    for (const ref of article.references) {
      if (ref?.url) console.log(`[refs]   - ${ref.url}`);
    }
  }
}

async function generateArticleWithRetries(frData, attempts, trendData = null) {
  let currentTrendData = trendData;
  let basePrompt = buildSystemPrompt(frData, currentTrendData);
  let prompt = basePrompt;
  let lastError = null;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    console.log(
      `Requesting Azure Agent for new FR article... (attempt ${attempt}/${attempts})`,
    );

    let draft;
    if (MOCK_DATA?.draft) {
      draft = MOCK_DATA.draft;
    } else {
      draft = await requestAgentJson(prompt, { agentName: AZURE_AGENT_NAME });
    }

    try {
      const newArticle = draft.newArticle;
      const newLabels = draft.newLabels || {};
      if (newArticle && typeof newArticle === "object") {
        newArticle.author = AUTHOR_NAME;
        normalizeBrandCaseInArticle(newArticle);
        assertNoForbiddenTermsInArticle(newArticle, "fr");
      }
      validateNewArticle(frData, newArticle);
      enforceTopicRotation(frData, newArticle);
      normalizeArticleDates(newArticle);
      return { newArticle, newLabels, trendData: currentTrendData };
    } catch (error) {
      lastError = error;
      console.warn(`Draft invalid: ${error.message}`);
      prompt = buildRetryPrompt(basePrompt, error, frData);
    }
  }

  throw (
    lastError ||
    new Error("Échec génération article après plusieurs tentatives")
  );
}

function validateResearchPayload(frData, payload) {
  const research = payload?.research;
  if (!research || typeof research !== "object") {
    const err = new Error("Réponse agent invalide: research manquant");
    err.code = "MISSING_RESEARCH";
    throw err;
  }
  const required = [
    "slug",
    "title",
    "description",
    "category",
    "primaryKeyword",
    "outline",
    "references",
  ];
  for (const key of required) {
    if (
      !research[key] ||
      (Array.isArray(research[key]) && research[key].length === 0)
    ) {
      const err = new Error(`Champ research manquant ou vide: ${key}`);
      err.code = "MISSING_FIELD";
      err.field = key;
      throw err;
    }
  }
  if (!Array.isArray(research.outline)) {
    const err = new Error("research.outline doit être un tableau");
    err.code = "BAD_RESEARCH";
    throw err;
  }
  if (!Array.isArray(research.references) || research.references.length === 0) {
    const err = new Error("research.references doit être un tableau non vide");
    err.code = "BAD_RESEARCH";
    throw err;
  }
  for (const ref of research.references) {
    if (
      !ref ||
      typeof ref !== "object" ||
      typeof ref.labelKey !== "string" ||
      typeof ref.url !== "string"
    ) {
      const err = new Error("Référence mal formée dans research.references");
      err.code = "BAD_REFERENCE";
      throw err;
    }
  }

  const slugs = new Set(
    (Array.isArray(frData.Articles) ? frData.Articles : [])
      .map((a) => a.slug)
      .filter(Boolean),
  );
  if (slugs.has(research.slug)) {
    const err = new Error(`Slug déjà existant: ${research.slug}`);
    err.code = "DUPLICATE_SLUG";
    err.slug = research.slug;
    throw err;
  }

  return research;
}

async function generateResearchWithRetries(frData, attempts, trendData, seoSuggestions) {
  let currentTrendData = trendData;
  let basePrompt = buildResearchPrompt(frData, currentTrendData, seoSuggestions);
  let prompt = basePrompt;
  let lastError = null;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    console.log(
      `Requesting Azure Agent for topic+references research... (attempt ${attempt}/${attempts})`,
    );
    try {
      const payload = await requestAgentJson(prompt, {
        agentName: AZURE_AGENT_RESEARCH_NAME,
      });
      const research = validateResearchPayload(frData, payload);
      enforceTopicRotation(frData, research);
      return { research, trendData: currentTrendData };
    } catch (error) {
      lastError = error;
      console.warn(`Research invalid: ${error.message}`);
      prompt = `${basePrompt}\n\n⚠️ Correction requise: ${error.message}. Retourne STRICTEMENT le JSON demandé.`;
    }
  }

  throw (
    lastError ||
    new Error("Échec génération research après plusieurs tentatives")
  );
}

async function draftArticleFromResearch(frData, research, validatedReferences) {
  const maxRetries = parseInt(process.env.AI_DRAFT_RETRIES || "2", 10);
  let lastError = null;
  const basePrompt = buildDraftPromptFromResearch(research, validatedReferences);
  let draftArticle = null;
  let accumulatedLabels = {};
  const appendDraftContent = async (minWords) => {
    const appendPayload = await azureOpenAIJson(
      buildDraftAppendPromptFromExistingArticle(draftArticle, { minWords }),
      {
        endpoint: AZURE_OPENAI_DRAFT_ENDPOINT,
        deployment: AZURE_OPENAI_DRAFT_DEPLOYMENT,
        apiVersion: AZURE_OPENAI_DRAFT_API_VERSION,
        temperature: 0.2,
        topP: 0.9,
        maxTokens: Math.min(2048, AZURE_OPENAI_DRAFT_MAX_TOKENS),
        system: "You are an expert French SEO writer. Output ONLY a JSON object.",
      },
    );
    const appendContent = appendPayload?.appendContent;
    if (!appendContent || typeof appendContent !== "string") {
      throw new Error("Append payload missing appendContent");
    }
    if (/https?:\/\//i.test(appendContent)) {
      const err = new Error("Append content contains URLs (forbidden)");
      err.code = "APPEND_HAS_URLS";
      throw err;
    }
    accumulatedLabels = {
      ...accumulatedLabels,
      ...(appendPayload?.newLabels || {}),
    };
    draftArticle.content = `${String(draftArticle.content || "").trim()}\n\n${appendContent.trim()}`;
  };
  const finalizeDraftArticle = () => {
    // Lock references to the already validated list.
    draftArticle.references = validatedReferences;
    // Normalize expected author for this repo.
    draftArticle.author = AUTHOR_NAME;
    normalizeBrandCaseInArticle(draftArticle);
    assertNoForbiddenTermsInArticle(draftArticle, "fr");
    validateNewArticle(frData, draftArticle);
    enforceTopicRotation(frData, draftArticle);
    normalizeArticleDates(draftArticle);
  };
  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    console.log(
      `Requesting Azure OpenAI draft... (attempt ${attempt}/${maxRetries + 1})`,
    );
    try {
      if (draftArticle && lastError && lastError.code === "TOO_SHORT") {
        await appendDraftContent(lastError.minWords);
      } else {
        const prompt =
          draftArticle && lastError && lastError.code === "TOO_LONG"
            ? buildDraftRepairPromptFromExistingArticle(draftArticle, {
                mode: "condense",
                minWords: process.env.SEO_MIN_WORDS || "1200",
                maxWords: lastError.maxWords,
              })
            : basePrompt;

        const payload = await azureOpenAIJson(prompt, {
          endpoint: AZURE_OPENAI_DRAFT_ENDPOINT,
          deployment: AZURE_OPENAI_DRAFT_DEPLOYMENT,
          apiVersion: AZURE_OPENAI_DRAFT_API_VERSION,
          temperature:
            draftArticle && lastError && lastError.code === "TOO_LONG" ? 0.2 : 0.3,
          topP: 0.9,
          maxTokens: AZURE_OPENAI_DRAFT_MAX_TOKENS,
          system: "You are an expert French SEO writer. Output ONLY a JSON object.",
        });

        const newArticle = payload?.newArticle;
        const newLabels = payload?.newLabels || {};
        if (!newArticle || typeof newArticle !== "object") {
          throw new Error("Draft payload missing newArticle");
        }

        accumulatedLabels = { ...accumulatedLabels, ...newLabels };
        draftArticle = newArticle;
      }

      finalizeDraftArticle();
      return { newArticle: draftArticle, newLabels: accumulatedLabels };
    } catch (error) {
      lastError = error;
      console.warn(`Draft invalid: ${error.message}`);
    }
  }

  if (draftArticle && lastError && lastError.code === "TOO_SHORT") {
    console.warn(
      "Draft still too short after retries, requesting a final expansion...",
    );
    try {
      await appendDraftContent(lastError.minWords);
      finalizeDraftArticle();
      return { newArticle: draftArticle, newLabels: accumulatedLabels };
    } catch (error) {
      lastError = error;
      console.warn(`Draft invalid: ${error.message}`);
    }
  }

  throw lastError || new Error("Échec génération draft Azure OpenAI");
}

function mergeLabels(target, labels) {
  if (!labels || typeof labels !== "object") return;
  for (const [key, value] of Object.entries(labels)) {
    if (value && typeof value === "string" && !(key in target)) {
      target[key] = value;
    }
  }
}

function assertTranslationPayload(translations, locales) {
  if (!translations || typeof translations !== "object") {
    throw new Error(
      `Translation payload missing or invalid. Received: ${typeof translations}`,
    );
  }
  const missing = [];
  for (const locale of locales) {
    const payload = translations[locale];
    if (!payload || !payload.Article) {
      missing.push(`${locale}.Article`);
      continue;
    }
    if (!payload.Article.title) missing.push(`${locale}.title`);
    if (!payload.Article.description) missing.push(`${locale}.description`);
    if (!payload.Article.content) missing.push(`${locale}.content`);
  }
  if (missing.length) {
    throw new Error(`Translation payload incomplete: ${missing.join(", ")}`);
  }
}

// Service page used for the closing CTA block (and the practitioner paragraph)
// of each refresh target. Other slugs fall back to the service of their backlog
// topic, then to the default service of their topic family.
const REFRESH_SERVICE_PATHS = {
  "conducteurs-securite-azure-openai-securisation-reseau-contenu": "/services/microsoft-consulting",
  "evaluer-qualite-assistants-ia-tests-scoring-regression": "/services/ai-consulting",
  "automatisation-processus-rh-finance-conformite-power-automate": "/services/microsoft-consulting",
  "outlook-add-in-automatiser-tri-securite-suivi-mails": "/products/outlook-addin",
  "comment-mesurer-roi-ia-kpi-pilotage": "/services/ai-consulting",
  "adoption-ia-roi-gouvernance-risques-feuille-route": "/services/ai-consulting",
  "construire-solution-rag-entreprise": "/services/ai-consulting",
};

function resolveRefreshService(article) {
  if (REFRESH_SERVICE_PATHS[article.slug]) return REFRESH_SERVICE_PATHS[article.slug];
  const topic = (ARTICLE_BACKLOG.topics || []).find((t) => t.id === article.topicId);
  if (topic && topic.service) return topic.service;
  const category = (ARTICLE_BACKLOG.categories || []).find((c) => c.id === article.topicFamily);
  return (category && category.defaultService) || "/services/ai-consulting";
}

const REFERENCES_TAIL_RE = /\n+---\s*\n#{2,3} [^\n]*\n(?:- \[[^\n]*\n?)+\s*$/;

/** Content as the model should see it: no references section, no CTA block (both regenerated by code). */
function stripGeneratedTail(content, service) {
  let text = String(content || "").trimEnd();
  text = text.replace(REFERENCES_TAIL_RE, "").trimEnd();
  const block = articleBacklog.buildLeadBlock({
    locale: "fr",
    service,
    serviceLabel: articleBacklog.resolveServiceLabel(ROOT, "fr", service),
  });
  if (text.includes(block)) text = text.replace(block, "").replace(/\n{3,}/g, "\n\n").trimEnd();
  return `${text}\n`;
}

/** FR content without the CTA block (what translators receive). */
function stripLeadBlock(content, service) {
  const block = articleBacklog.buildLeadBlock({
    locale: "fr",
    service,
    serviceLabel: articleBacklog.resolveServiceLabel(ROOT, "fr", service),
  });
  return String(content || "").replace(block, "").replace(/\n{3,}/g, "\n\n");
}

/**
 * Local-only, transactional refresh of existing FR articles + 4 translations.
 * Usage: node scripts/ai-ressources-update.js --refresh=<slug>[,<slug>] [--apply] [--mock=file]
 * Nothing is written unless --apply is given AND every step succeeded.
 */
async function runRefresh() {
  const today = isoDateToday();
  const redirectedKeys = topicScope.loadRedirectedKeys(ROOT);
  const blockedSlugs = new Set([
    ...Object.keys(require("../src/data/articles-consolidated.json")),
    ...Array.from(redirectedKeys, (key) => String(key).split("/")[1]),
  ]);
  const frData = loadJSON(FR_PATH);
  const servicePaths = {};
  const articlesBySlug = new Map((frData.Articles || []).map((a) => [a.slug, a]));
  for (const slug of REFRESH_SLUGS) {
    const art = articlesBySlug.get(slug);
    if (art) servicePaths[slug] = resolveRefreshService(art);
  }
  const mock = MOCK_DATA?.refresh || null;
  const deps = {
    research: async (article) => {
      if (mock) return mock.references;
      ensureAzureEnv();
      const payload = await requestAgentJson(
        buildRefreshResearchPrompt(article, { today }),
        { agentName: AZURE_AGENT_RESEARCH_NAME },
      );
      const carrier = {
        title: article.title,
        slug: article.slug,
        content: "",
        references: Array.isArray(payload?.references) ? payload.references : [],
      };
      await repairReferences(carrier, detectTopic(article) || "general");
      return carrier.references;
    },
    promptView: (article) => ({
      ...article,
      content: stripGeneratedTail(article.content, servicePaths[article.slug]),
    }),
    draft: async (prompt) => {
      if (mock) return mock.draft;
      ensureOpenAIEnv();
      return azureOpenAIJson(prompt, {
        endpoint: AZURE_OPENAI_DRAFT_ENDPOINT,
        deployment: AZURE_OPENAI_DRAFT_DEPLOYMENT,
        apiVersion: AZURE_OPENAI_DRAFT_API_VERSION,
        temperature: 0.3,
        topP: 0.9,
        maxTokens: AZURE_OPENAI_DRAFT_MAX_TOKENS,
        system: "You are an expert French writer. Output ONLY a JSON object.",
      });
    },
    postProcess: async (article) => {
      const service = servicePaths[article.slug];
      normalizeBrandCaseInArticle(article);
      assertNoForbiddenTermsInArticle(article, "fr");
      const problems = topicScope.articleScopeProblems(article, { redirectedKeys });
      if (problems.length) {
        throw new Error(`refresh: ${article.slug}: out of scope: ${problems.join("; ")}`);
      }
      syncContentReferencesSection(article);
      sanitizeContentExternalLinks(article);
      article.content = articleBacklog.insertLeadPath(article.content, {
        locale: "fr",
        service,
        serviceLabel: articleBacklog.resolveServiceLabel(ROOT, "fr", service),
      });
      articleBacklog.assertLeadPath(article, "fr", service);
    },
    translate: async (article, labels) => {
      if (mock) return mock.translations;
      ensureOpenAIEnv();
      const service = servicePaths[article.slug];
      return azureOpenAITranslateJson(
        buildTranslatePrompt(
          { ...article, content: stripLeadBlock(article.content, service) },
          labels,
        ),
      );
    },
    localize: async (entry, locale, article) => {
      const service = servicePaths[article.slug];
      normalizeBrandCaseInArticle(entry, locale);
      assertNoForbiddenTermsInArticle(entry, locale);
      const scope = topicScope.checkTopicScope({ title: entry.title, slug: entry.slug });
      if (!scope.ok) {
        throw new Error(`refresh: ${locale}:${entry.slug} "${entry.title}" rejected: ${scope.reason}`);
      }
      const frWithoutCta = { ...article, content: stripLeadBlock(article.content, service) };
      const parity = articleBacklog.translationParityIssues(frWithoutCta, entry);
      if (parity.length) throw new Error(`refresh: [parity] ${locale}:${entry.slug}: ${parity.join("; ")}`);
      entry.content = articleBacklog.insertLeadPath(
        articleBacklog.localizeLeadLinks(entry.content, locale),
        { locale, service, serviceLabel: articleBacklog.resolveServiceLabel(ROOT, locale, service) },
      );
      articleBacklog.assertLeadPath(entry, locale, service);
    },
    validateFinal: async (article, locale) => {
      const errors = validateArticleMetadata([article]);
      if (errors.length) throw new Error(`refresh: ${locale}: ${errors.join("; ")}`);
    },
  };
  const results = await refreshArticles({
    slugs: REFRESH_SLUGS,
    today,
    translationsDir: TRANSLATIONS_DIR,
    locales: LOCALES,
    servicePaths,
    blockedSlugs,
    apply: APPLY && !DRY,
    deps,
  });
  for (const r of results) {
    console.log(`\n${r.slug}: ${r.wordsBefore} -> ${r.wordsAfter} words`);
    for (const line of r.changeSummary) console.log(`  - ${line}`);
  }
  console.log(
    "\nReview `git diff src/translations/*/ressources.json`, run the validators, then commit.",
  );
}

async function main() {
  if (!fs.existsSync(FR_PATH)) {
    throw new Error(`Canonical FR ressources file not found: ${FR_PATH}`);
  }
  if (REFRESH_SLUGS.length) {
    return runRefresh();
  }
  if (!MOCK_DATA) {
    ensureAzureEnv();
  }

  const frData = loadJSON(FR_PATH);

  // Topic selection: deterministic, from the backlog (data/article-backlog.json).
  const frArticles = Array.isArray(frData.Articles) ? frData.Articles : [];
  const backlogErrors = articleBacklog.validateBacklog(ARTICLE_BACKLOG, {
    servicePaths: articleBacklog.loadServicePaths(ROOT),
  });
  if (backlogErrors.length) {
    throw new Error(`Invalid ${articleBacklog.BACKLOG_PATH}:\n- ${backlogErrors.join("\n- ")}`);
  }

  const forcedTopic = articleBacklog.resolveForcedTopic(ARTICLE_BACKLOG, {
    topic: process.env.FORCE_TOPIC,
    keywords: String(process.env.FORCE_TOPIC_KEYWORDS || "").split(","),
    category: String(process.env.FORCE_TOPIC_CATEGORY || "").trim(),
  });
  if (forcedTopic) {
    const violation = articleBacklog.forcedTopicViolation(ARTICLE_BACKLOG, forcedTopic, frArticles, {
      skipRotation: SKIP_TOPIC_ROTATION,
    });
    if (violation) {
      throw new Error(
        `FORCE_TOPIC "${process.env.FORCE_TOPIC}" (${forcedTopic.category}) refused by the rotation rules: ${violation}. ` +
          "Re-run with skip_topic_rotation to override.",
      );
    }
    CURRENT_TOPIC = forcedTopic;
    console.log(`[topic] Forced topic: "${forcedTopic.title}" (${forcedTopic.category})`);
  } else {
    const selection = articleBacklog.selectNextTopic({
      backlog: ARTICLE_BACKLOG,
      articles: frArticles,
      skipRotation: SKIP_TOPIC_ROTATION,
    });
    if (!selection.topic) {
      throw new Error(
        `No topic available (${selection.reason}). Add topics to ${articleBacklog.BACKLOG_PATH}.`,
      );
    }
    CURRENT_TOPIC = selection.topic;
    for (const [category, reason] of Object.entries(selection.blocked)) {
      if (reason) console.log(`[topic] Category "${category}" blocked: ${reason}`);
    }
    console.log(
      `[topic] Selected: "${CURRENT_TOPIC.title}" (${CURRENT_TOPIC.category}, ${CURRENT_TOPIC.intent})`,
    );
  }
  const topicService = CURRENT_TOPIC.service;
  const leadLabel = (locale) =>
    articleBacklog.resolveServiceLabel(ROOT, locale, topicService);

  let selectedTopic = {
    suggestedTopic: CURRENT_TOPIC.title,
    keywords: CURRENT_TOPIC.keywords.fr,
    suggestedSlug: CURRENT_TOPIC.id,
    category: CURRENT_TOPIC.category,
  };
  if (!MOCK_DATA && !OFFLINE_MODE) {
    try {
      selectedTopic = await enrichKeywordsWithSuggest(selectedTopic);
    } catch (error) {
      console.warn(`[topic] Keyword suggestions unavailable: ${error.message}`);
    }
  }
  const baseKeywords = new Set(CURRENT_TOPIC.keywords.fr.map((k) => k.toLowerCase()));
  CURRENT_TOPIC = {
    ...CURRENT_TOPIC,
    relatedQueries: selectedTopic.keywords.filter((k) => !baseKeywords.has(k.toLowerCase())),
  };
  const trendData = { selectedTopic, provider: "backlog", usedFallback: false };
  console.log(`[topic] Target keywords: ${selectedTopic.keywords.join(", ")}`);

  const seoSuggestions = buildSEOSuggestions(selectedTopic);

  let newArticle;
  let newLabels;

  if (AI_TWO_STEP) {
    if (!MOCK_DATA) {
      ensureOpenAIEnv();
    }
    const { research } = await generateResearchWithRetries(
      frData,
      parseInt(process.env.AI_RESEARCH_RETRIES || "2", 10),
      trendData,
      seoSuggestions,
    );

    const refCarrier = {
      title: research.title,
      slug: research.slug,
      content: "",
      references: Array.isArray(research.references) ? research.references : [],
    };
    await repairReferences(refCarrier, research.category || "general");
    const validatedReferences = Array.isArray(refCarrier.references)
      ? refCarrier.references
      : [];

    const drafted = await draftArticleFromResearch(
      frData,
      research,
      validatedReferences,
    );
    newArticle = drafted.newArticle;
    newLabels = drafted.newLabels || {};
  } else {
    const drafted = await generateArticleWithRetries(
      frData,
      parseInt(process.env.AI_ARTICLE_RETRIES || "3", 10),
      trendData,
    );
    newArticle = drafted.newArticle;
    newLabels = drafted.newLabels || {};
  }

  // Validate that the article is AI related (not general business topics)
  console.log("Validating article topic relevance...");
  assertAIRelatedTopic(newArticle, "generated article");
  console.log("✅ Article topic validation passed - AI focus confirmed");

  // Legacy keyword category, only used to pick fallback references.
  const articleCategory = detectTopic(newArticle) || "general";
  newArticle.topicId = CURRENT_TOPIC.id;
  newArticle.topicFamily = CURRENT_TOPIC.category;
  applyArticleTaxonomy(newArticle, {
    category: articleBacklog.topicSiteCategory(ARTICLE_BACKLOG, CURRENT_TOPIC),
  });
  // Tags come from the topic (the taxonomy defaults are Microsoft-centred).
  newArticle.tags = articleBacklog.topicTags(CURRENT_TOPIC, "fr");
  {
    // Category-aware scope gate before anything is written.
    const problems = topicScope.articleScopeProblems(newArticle, {
      redirectedKeys: topicScope.loadRedirectedKeys(ROOT),
    });
    if (problems.length) {
      throw new Error(`[scope] ${newArticle.slug} rejected before write: ${problems.join("; ")}`);
    }
  }
  await repairReferences(newArticle, articleCategory);
  syncContentReferencesSection(newArticle);
  sanitizeContentExternalLinks(newArticle);
  normalizeArticleDates(newArticle);
  // Translate from the version without the CTA: each locale gets its own
  // CTA block with locale-prefixed links, added by code below.
  const articleForTranslation = { ...newArticle };
  newArticle.content = articleBacklog.insertLeadPath(newArticle.content, {
    locale: "fr",
    service: topicService,
    serviceLabel: leadLabel("fr"),
  });
  articleBacklog.assertLeadPath(newArticle, "fr", topicService);
  logArticleMetrics(newArticle, "FR");

  if (DRY || !APPLY) {
    console.log("[dry-run] Would append article to FR:", {
      newArticle,
      newLabels,
    });
  } else {
    const updated = { ...frData };
    updated.Articles = Array.isArray(updated.Articles)
      ? updated.Articles.slice()
      : [];
    updated.Articles.push({ ...newArticle, content: newArticle.content });
    mergeLabels(updated, newLabels);
    saveJSON(FR_PATH, updated);
    console.log("FR updated with 1 Article.");
  }

  console.log("Requesting Azure OpenAI translations (EN/DE/ES/PT)...");
  let translations;
  if (MOCK_DATA?.translations) {
    translations = MOCK_DATA.translations;
  } else {
    ensureOpenAIEnv();
    translations = await azureOpenAITranslateJson(
      buildTranslatePrompt(articleForTranslation, newLabels, CURRENT_TOPIC),
    );
  }
  if (REQUIRE_TRANSLATIONS) {
    assertTranslationPayload(translations, LOCALES);
  }

  for (const locale of LOCALES) {
    const targetPath = path.join(TRANSLATIONS_DIR, locale, "ressources.json");
    if (!fs.existsSync(targetPath)) {
      console.warn(`[WARN] Missing ${locale}/ressources.json; skipping.`);
      continue;
    }
    const data = loadJSON(targetPath);
    data.Articles = Array.isArray(data.Articles) ? data.Articles : [];
    const seenSlugs = new Set(data.Articles.map((a) => a.slug));

    const payload = translations[locale];
    if (!payload || !payload.Article) {
      const message = `[WARN] Missing translation payload for ${locale}; skipping.`;
      if (REQUIRE_TRANSLATIONS) {
        throw new Error(message);
      }
      console.warn(message);
      continue;
    }
    const articleTr = payload.Article;
    const labelsTr = payload.labels || {};
    const localizedArticle = {
      slug: newArticle.slug,
      title: articleTr.title,
      description: articleTr.description,
      content: articleTr.content,
      ...(Array.isArray(articleTr.faq) && articleTr.faq.length ? { faq: articleTr.faq } : {}),
      author: newArticle.author,
      date: newArticle.date,
      updated: newArticle.updated,
      category: newArticle.category,
      tags: articleBacklog.topicTags(CURRENT_TOPIC, locale),
      topicId: newArticle.topicId,
      topicFamily: newArticle.topicFamily,
      references: newArticle.references,
    };
    normalizeBrandCaseInArticle(localizedArticle, locale);
    assertNoForbiddenTermsInArticle(localizedArticle, locale);
    // Hard scope gate on every localized output (translations can drift off-topic).
    {
      const scope = topicScope.checkTopicScope({
        title: localizedArticle.title,
        slug: localizedArticle.slug,
      });
      if (!scope.ok) {
        throw new Error(
          `[scope] ${locale}:${newArticle.slug} "${localizedArticle.title}" rejected: ${scope.reason}`,
        );
      }
    }

    // Parity with FR is checked before the CTA is added on both sides.
    const parityIssues = articleBacklog.translationParityIssues(
      articleForTranslation,
      { ...localizedArticle, content: localizedArticle.content },
    );
    if (parityIssues.length) {
      const message = `[parity] ${locale}:${newArticle.slug}: ${parityIssues.join("; ")}`;
      if (REQUIRE_TRANSLATIONS) throw new Error(message);
      console.warn(message);
    }
    localizedArticle.content = articleBacklog.insertLeadPath(
      articleBacklog.localizeLeadLinks(localizedArticle.content, locale),
      { locale, service: topicService, serviceLabel: leadLabel(locale) },
    );
    articleBacklog.assertLeadPath(localizedArticle, locale, topicService);

    if (
      REQUIRE_TRANSLATIONS &&
      isDuplicateTranslation(localizedArticle, newArticle)
    ) {
      throw new Error(
        `[ERROR] ${locale} translation matches FR content for ${newArticle.slug}.`,
      );
    }

    if (
      hasUnnecessaryCaps(localizedArticle.title) ||
      hasUnnecessaryCaps(localizedArticle.description)
    ) {
      console.warn(`[WARN] Caps heuristic flagged in ${locale} article text.`);
    }

    if (DRY || !APPLY) {
      console.log(`[dry-run] Would append to ${locale}:`, {
        article: localizedArticle,
        labels: labelsTr,
      });
      continue;
    }

    if (!seenSlugs.has(localizedArticle.slug)) {
      data.Articles.push(localizedArticle);
    }
    mergeLabels(data, labelsTr);
    saveJSON(targetPath, data);
    console.log(`${locale} updated.`);
  }

  if (TRANSLATE_EXISTING && APPLY && !DRY) {
    const spawnSync = require("child_process").spawnSync;
    console.log("Regenerating translations for existing articles...");
    const result = spawnSync(
      "node",
      // Translate only missing/untranslated items. Forcing full retranslation
      // every run is expensive and increases 429/timeout risk in CI.
      ["scripts/translate-articles.js", "--apply"],
      {
        stdio: "inherit",
        env: process.env,
      },
    );
    if (result.status !== 0) {
      throw new Error(
        `translate-articles.js failed with exit code ${result.status}`,
      );
    }
  }

  console.log("Done.");
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  });
}

module.exports = {
  buildSystemPrompt,
  buildDraftPromptFromResearch,
  buildDraftRepairPromptFromExistingArticle,
  buildDraftAppendPromptFromExistingArticle,
  buildRetryPrompt,
  buildResearchPrompt,
  buildTranslatePrompt,
  editorialRules,
  resolveRefreshService,
  stripGeneratedTail,
  stripLeadBlock,
  REFRESH_SERVICE_PATHS,
};
