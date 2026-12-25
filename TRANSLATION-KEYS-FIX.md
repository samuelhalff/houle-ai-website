# Translation Keys Index

This document tracks translation keys added or modified in the repository.

## Namespace: commercial (commercial.json, new, 24.12.2026)

Shared commercial journey copy: offer notes beside the first contact action of
each offer page, the AI consulting pilot action, and the editable "your enquiry
is about" field of the contact form (src/data/contact-intents.ts). Amounts are
registry tokens (`{chat.*}`, src/data/commercial-facts.ts), never numbers.

| Key | Description |
|-----|-------------|
| `Offer.QuoteBasis` | No published price: scope and price set per project before any commitment |
| `Offer.NextStep` | Next step after the contact action (first conversation) |
| `Offer.ChatPrice` | Chat-managed website Essential price, both payment options, VAT note (tokens) |
| `Offer.ChatNextStep` | Free mock-up before commitment |
| `Offer.PilotTitle`, `Offer.PilotText`, `Offer.PilotButton` | AI consulting block after the measured-pilot step |
| `Context.Label`, `Context.Hint` | Contact form field prefilled from `?sujet=` |
| `Intents.<intent>` | Label of each intent: ai-consulting, ai-pilot, microsoft-consulting, ai-agents, swiss-gpt, chat-website, word-addin, outlook-addin |
| `Offer.Button` | Label of the offer pages' contact action (25.12.2026, replaces `CTA.Demo` of swiss-gpt, word-addin, outlook-addin): the action opens the contact form, never a demo |
| `Offer.PilotNextStep` | Next step for the `ai-pilot` intent (25.12.2026); which next step each intent shows: `INTENT_NEXT_STEP` in src/data/contact-intents.ts |
| `Hosting.Title`, `Hosting.Statement` | Hosting options for consulting projects. Managed agents and solutions describe their Azure Switzerland deployments in their own features and FAQs. |
| `Hosting.Short` | Short form of the same statement |

All five locales (fr, en, de, es, pt) carry every key; guards: scripts/commercial-journey.test.js, scripts/commercial-facts.test.js.

## Namespace: resources (ressources.json)

### Banner Section

Keys for the bottom banner on article pages in the Resources section.

| Key | Description |
|-----|-------------|
| `banner.questions_about_article` | Title for the article page banner asking if user has questions about the current article |
| `banner.banner_body` | Body text explaining that experts can help understand details and implications |
| `banner.contact_button` | CTA button text to contact the team |

#### Translations

**English (en):**
```json
{
  "banner": {
    "questions_about_article": "Questions about this article?",
    "banner_body": "Our experts are here to help you understand the details and implications for your business. Get personalized advice tailored to your situation.",
    "contact_button": "Contact our team"
  }
}
```

**French (fr):**
```json
{
  "banner": {
    "questions_about_article": "Des questions sur cet article ?",
    "banner_body": "Nos experts peuvent vous aider à comprendre les détails et les conséquences pour votre activité. Obtenez des conseils personnalisés adaptés à votre situation.",
    "contact_button": "Contacter notre équipe"
  }
}
```

**German (de):**
```json
{
  "banner": {
    "questions_about_article": "Fragen zu diesem Artikel?",
    "banner_body": "Unsere Experten helfen Ihnen, die Details und Auswirkungen auf Ihr Unternehmen zu verstehen. Erhalten Sie persönliche Beratung, die auf Ihre Situation zugeschnitten ist.",
    "contact_button": "Kontaktieren Sie unser Team"
  }
}
```

**Spanish (es):**
```json
{
  "banner": {
    "questions_about_article": "¿Preguntas sobre este artículo?",
    "banner_body": "Nuestros expertos le ayudarán a entender los detalles y las implicaciones para su empresa. Reciba asesoramiento personalizado adaptado a su situación.",
    "contact_button": "Contacte con nuestro equipo"
  }
}
```

**Portuguese (pt):**
```json
{
  "banner": {
    "questions_about_article": "Dúvidas sobre este artigo?",
    "banner_body": "Os nossos especialistas podem ajudá‑lo a compreender os detalhes e as implicações para o seu negócio. Receba aconselhamento personalizado adaptado à sua situação.",
    "contact_button": "Contacte a nossa equipa"
  }
}
```

### Usage

These keys are used in the article page component (`app/[locale]/ressources/articles/[slug]/page.tsx`) to display a localized contact banner at the bottom of each article.

---

## Namespace: contact (contact.json)

Keys for the contact page and contact form.

| Key | Description |
|-----|-------------|
| `Title` | Page heading |
| `Contact.CompanyName` | Company name |
| `Contact.Email` | Contact email address |
| `Contact.Phone` | Contact phone number |
| `Contact.Address` | Company address |
| `Form.Name` | Name field label |
| `Form.Email` | Email field label |
| `Form.Message` | Message field label |

---

## Namespace: cookie (cookie.json)

Keys for the cookie consent banner.

| Key | Description |
|-----|-------------|
| `Title` | Banner title |
| `Text` | Banner body text |
| `LearnMore` | Link text for cookie settings page |
| `Accept` | Accept button label |
| `Decline` | Decline button label |
| `Manage` | Manage cookies button label |

---

## Namespace: navbar (navbar.json)

Keys for the navigation bar.

| Key | Description |
|-----|-------------|
| `Home` | Home link label |
| `Services` | Services link label |
| `About` | About link label |
| `Contact` | Contact link label |

---

## Namespace: footer (footer.json)

Keys for the site footer.

| Key | Description |
|-----|-------------|
| `Copyright` | Copyright notice text |

---

## Namespace: home (home.json)

Keys for the home page.

| Key | Description |
|-----|-------------|
| `Hero.Title` | Hero section headline |
| `Hero.Description` | Hero section description |
| `Services.Title` | Services section heading |

---

## Namespace: ai-consulting (ai-consulting.json)

Keys added or changed for the vendor-neutral positioning (2026-10). `Presentation.AzureAI.*` was removed and replaced by `Presentation.ModelsHosting.*`.

| Key | Description |
|-----|-------------|
| `Presentation.Approach.Steps[]` | Six method steps (`Title`, `Text`): discovery workshop, use-case selection, model and hosting choice, pilot, production, governance |
| `Presentation.ModelsHosting.Title` | Heading of the "models and hosting" section |
| `Presentation.ModelsHosting.Intro` | Intro paragraph of the section |
| `Presentation.ModelsHosting.Choice.Title` / `.Text` | When to choose which kind of model |
| `Presentation.ModelsHosting.OpenSource.Title` / `.Text` | Open-source models hosted in Switzerland |
| `Presentation.ModelsHosting.Swiss.Title` / `.Text` | What "hosted in Switzerland" means concretely |
| `Presentation.ModelsHosting.Proprietary.Title` / `.Text` | When Microsoft, OpenAI, Anthropic or Mistral are the right choice |
| `Presentation.ModelsHosting.Limits.Title` / `.Text` | What we do not promise |

---

## Namespace: faq (faq.json)

| Key | Description |
|-----|-------------|
| `Question23` / `Answer23` | Which AI models we work with |
| `Question24` / `Answer24` | What "hosted in Switzerland" means concretely |
| `Question25` / `Answer25` | When an open-source model hosted in Switzerland beats a US AI subscription |

The home page reads `Question1`–`Question25` (see `app/[locale]/page.tsx`).

---

## Namespace: resources, mid-article CTA (ressources.json)

| Key | Description |
|-----|-------------|
| `ContextualCTA.Title` / `Description` / `PrimaryCTA` | Generic mid-article CTA (links to contact) |
| `ContextualCTA.Services.ai-consulting.{Title,Description,ServiceCTA}` | CTA for AI strategy, governance, security articles |
| `ContextualCTA.Services.microsoft-consulting.{Title,Description,ServiceCTA}` | CTA for automation, Power Platform, data articles |

Category to service mapping lives in `src/lib/articleCta.ts`; categories without a service (business-operations) use the generic copy.

## Article end WhatsApp, service pillar and typical situations (Oct 2026)

Added in all locales (`fr`, `en`, `de`, `es`, `pt`):

| Key | Usage |
| --- | --- |
| `ressources:banner.whatsapp_button` | WhatsApp button in the end-of-article block (`contact_channel_click`, placement `article_end`) |
| `ai-consulting:Presentation.UseCases.PillarLabel`, `microsoft-consulting:Presentation.UseCases.PillarLabel` | Label of the reference guide card (`src/lib/serviceArticles.ts`, `service-pillar-card.tsx`) |
| `<service>:Presentation.TypicalSituations.{Title,Disclaimer,SituationLabel,WhatWeDoLabel,Cases[].Situation,Cases[].WhatWeDo}` | Fictional typical situations block (`service-typical-situations.tsx`) on both service pages |

Reworded: `Presentation.UseCases` / `Presentation.RealCases` titles, intros and summaries (ongoing anonymous hospital engagement, school scenario, other examples and decision guides without names or figures). Removed: `contact:Contact.Phone` (unused placeholder). Renamed (fr): `microsoft-consulting:IntegrationFlows.TeamsSharePointApprovals` → `TeamsSharePoint`.

## Cookie banner translated, Consent Mode regional defaults (Oct 2026)

The cookie banner now reads the `cookie` namespace (`app/layout.tsx`) instead of hard-coded English. Changed values in all locales (`fr`, `en`, `de`, `es`, `pt`): `cookie:Title`, `cookie:Text`, `cookie:Accept`, `cookie:Decline` (now "Refuse": it denies analytics and ad signals), `cookie:LearnMore` (links to the cookies policy). The contact form attribution notice (`attributionNotice`) is hard-coded per locale in `app/[locale]/contact/page.tsx`, like the other form labels.

## Namespace: legal (legal.json) — privacy and cookies policies translated (Oct 2026)

New namespace in all locales (`fr`, `en`, `de`, `es`, `pt`), rendered by `app/[locale]/legal/LegalDocument.tsx` for `/legal/privacy` and `/legal/cookies` (previously hard-coded English).

| Key | Description |
|-----|-------------|
| `LastUpdated` | "Last updated: {date}" label; the date comes from the document's record in `src/data/content-revisions.json` (`legal:terms`, `legal:privacy`, `legal:cookies`) |
| `Privacy.{MetaTitle,MetaDescription,Title,Subtitle}` | Privacy policy metadata and header |
| `Privacy.Sections[].{Title,Blocks[]}` | Privacy policy sections |
| `Cookies.{MetaTitle,MetaDescription,Title,Subtitle}` | Cookies policy metadata and header |
| `Cookies.Sections[].{Title,Blocks[]}` | Cookies policy sections |

Block types: `p` (`text`), `h3` (`text`), `ul` (`items[]`), `box` (`heading?`, `lines?[]`, `items?[]`, `note?`), `rights` (`items[].{label,text}`), `links` (`heading`, `items[].{label,href}`). `scripts/validate-translations.js` fails the build when a locale's `legal.json` structure (sections, block types, list lengths, `href`s) differs from `en`. The privacy policy states that the Google Analytics identifier is added to a message unless the visitor refused analytics.

## Namespace: legal (legal.json) — terms of service translated (Dec 2026)

`/legal/terms` was hard-coded English in every locale, with a static English title and no canonical or hreflang. It is now rendered by `LegalDocument` like the two policies, with route-specific canonical and alternates (`getPageMetadata`). The text is a faithful translation of the former English page (no change of substance; `TERMS_LAST_UPDATED` stays 2025-11-24).

| Key | Description |
|-----|-------------|
| `Terms.{MetaTitle,MetaDescription,Title,Subtitle}` | Terms of service metadata and header |
| `Terms.Sections[].{Title,Blocks[]}` | Thirteen sections; new block type `ol` (`items[]`) for the ordered dispute-resolution steps |

Dates are per document in `src/data/content-revisions.json` (records `legal:terms`, `legal:privacy`, `legal:cookies`, each hashing its own section of `legal.json`); the same date is shown on the page and used as the sitemap lastmod. A text change without a new date fails `npm run test:revisions` (`node scripts/content-revisions.js --write` stamps it). Changed values (Dec 2026): `Privacy.Sections[3]` second paragraph (attribution erased after « Refuser », nothing sent), `legal:privacy` 2026-12-24. Guards: `src/lib/legal-pages.test.ts`, `scripts/content-revisions.test.js`.

## Contact form copy (Dec 2026)

Hard-coded per locale in `app/[locale]/contact/page.tsx` (not a JSON namespace): new `labels.messageHint` (500-character limit), `result.{successTitle,successBody,sendAnother,errorBody}` (persistent result region, replaces `toasts`), `errors.maxLength` now states the limit, `attributionNotice` now starts with "unless you refused cookies". Share buttons (`src/components/ui/ShareButtons.tsx`, `SHARE_LABELS`) carry their own five-locale labels; related articles use the existing `ressources:ReadArticle`.

## Same opt-out rule for every country (Nov 2026)

No new keys. Changed values in all locales: `cookie:Text`; in `legal.json`, `Cookies.Sections[0]` (second paragraph), `Cookies.Sections[1]` ("How we measure visits", now six `p` blocks: rule, GA4 and GTM, what is measured, retention, US transfer, how to refuse; the regional list is gone), the advertising signals paragraph in `Cookies.Sections[3]`, `Privacy.Sections[3]` blocks 0 and 2, and a new item in the `Privacy.Sections[9]` list (Swiss-U.S. Data Privacy Framework). `PRIVACY_LAST_UPDATED` is 2026-11-23.

## Namespace: chat-website (chat-website.json) — chat-managed website product (Oct 2026)

New namespace in all locales (`fr`, `en`, `de`, `es`, `pt`), rendered by `app/[locale]/products/chat-website/page.tsx` (`/products/chat-website/`, English slug shared by all locales).

| Key | Description |
|-----|-------------|
| `Name` | Product name (breadcrumb, Service JSON-LD) |
| `Breadcrumb` | "Products" breadcrumb label |
| `Hero.{Badge,Title,Description}` | Hero eyebrow, H1 and intro |
| `Answer` | Answer-first paragraph |
| `How.{Eyebrow,Title,Description}` | "How it works" section header |
| `How.{Ask,Clarify,Check,Publish}.{Title,Description}` | The four steps from request to publication |
| `Assistant.{Title,Description}` | Assistant rules section header |
| `Assistant.{Design,Readability,Seo,Limits}.{Title,Description}` | What the configured assistant protects and when it escalates |
| `Included.{Title,Description}` | "What your site comes with" header |
| `Included.{Fast,Swiss,Languages,Seo,Ownership}.{Title,Description}` | Site characteristics |
| `Audience.{Title,Description}` | Target audience card |
| `Pricing.{Title,Description,Recommended,Preview,Subscription}` | Pricing header (CHF excl. VAT), "recommended" badge, free mock-up note, AI subscription note |
| `Pricing.{Essential,Pro,Premium}.{Name,Setup,Monthly,Includes}` | The three tiers (CHF 990 + 29/month, 1'900 + 49/month, 3'900 + 149/month) |
| `Pricing.Essential.Alt` | No-setup-fee alternative (CHF 79/month, 24-month commitment) |
| `Pricing.MonthlyIncludes` | Shared line: what every monthly fee covers |
| `Pricing.Options.{Title,Text}` | Extra language CHF 400; menu/booking and logo on request |
| `Pricing.Ark.{Before,Link,After}` | Ark Fiduciaire package note; `Link` is the anchor to https://ark-fid.ch |
| `Faq.Title`, `Faq.Q1`–`Faq.Q6`.`{Question,Answer}` | Visible FAQ, also emitted as FAQPage JSON-LD |
| `CTA.{Title,Description,Button}` | Closing call to action (links to `/contact/`) |

Also added: `metadata:pages./products/chat-website.{title,description,keywords}` in all locales. Navbar/mobile menu entries (`app/[locale]/layout.tsx`), the footer label `chatWebsite` (`app/[locale]/shared/footer.tsx`) and the products index card (`app/[locale]/products/page.tsx`) are hard-coded per locale like the other products.

### chat-website: `Demo` (animated chat/site illustration)

Used by `src/components/ChatSiteDemo.tsx` (strings passed as props from `app/[locale]/products/chat-website/page.tsx`). All 5 locales. The restaurant "Le Petit Comptoir" is fictional and not translated.

| Key | Description |
|-----|-------------|
| `Demo.Label` | `aria-label` of the whole illustration (scene summary) |
| `Demo.Fiction` | Small badge marking the mini site as an example |
| `Demo.Tagline` | One-line text on the mini site |
| `Demo.HoursTitle` | "Opening hours" heading on the mini site |
| `Demo.{Mon,TueFri,SatSun}` | Day labels |
| `Demo.{HMon,HTueFri,HSatSun}` | Hours per day group |
| `Demo.Closed` | Replaces Monday hours after publishing |
| `Demo.{User1,Assistant1,User2,Assistant2}` | Chat messages in order (request, check question, "Yes", "Published ✓") |
| `Demo.{Pause,Play}` | `aria-label` of the pause/play toggle button (WCAG 2.2.2) |

### Hero demos (`Demo` keys) on product and service pages

Shared frame: `src/components/demo/DemoFrame.tsx` (window chrome, timing, pause/play, reduced motion), scenes in `src/components/demo/scenes.tsx`, key lists in `src/components/demo/keys.ts`. Every namespace below has `Demo.{Label,Pause,Play,Fiction}` (aria summary, pause and play button labels, "Example" badge) plus scene text. All names in the scenes are fictional; texts contain no figures.

| Namespace | Scene | Keys under `Demo` |
|-----------|-------|-------------------|
| `chat-website` | chat edits a restaurant site | see above (`Tagline`, `Closed`, `User1`... ) |
| `outlook-addin` | draft a reply in a mail | `MailSubject, MailBody, PaneTitle, Action, Draft, Insert, ReplyTitle` |
| `word-addin` | simplify a clause | `DocTitle, Clause, Rewrite, PaneTitle, Action, Hint, Apply` |
| `swiss-gpt` | answer from internal documents with a source | `Question, Answer, SourceLabel, SourcesTitle, Doc1-3, Tag` |
| `ai-agents` | requests sorted by rules, uncertain one to a person | `InboxTitle, Req1-3, Tag1-3, RulesTitle, Rule1-3, Review` |
| `ai-consulting` | workshop to production, use cases reviewed | `Step1-5, ShortTitle, Use1-3, Keep, Skip` |
| `microsoft-consulting` | automated approval flow | `FlowTitle, Step1-3, LibTitle, Pending, Approved, Notified` |

Not covered: products hub, services hub, solutions hub and `solutions/[useCase]` (catalogue pages or 21 use-case pages without one scene each could honestly show).

### Related articles heading (`RelatedArticles` key)

Top-level key `RelatedArticles` in `src/translations/<locale>/ressources.json`, used by `app/[locale]/ressources/articles/components/RelatedArticles.tsx` (previously fell back to English on every locale).

| Locale | Value |
|--------|-------|
| en | Related articles |
| fr | Articles liés |
| de | Verwandte Artikel |
| es | Artículos relacionados |
| pt (Brazilian) | Artigos relacionados |

### Article update date (`LastUpdated` key)

Top-level key `LastUpdated` in `src/translations/<locale>/ressources.json`, used by `app/[locale]/ressources/articles/[slug]/page.tsx` before the `updated` date (rendered in a `<time datetime>` element, only when it differs from the publication date). The page showed ": 28/10/2026" without it.

| Locale | Value |
|--------|-------|
| en | Updated on |
| fr | Mis à jour le |
| de | Aktualisiert am |
| es | Actualizado el |
| pt | Atualizado em |

### Article references heading and scrollable regions (`References`, `TableRegion`, `CodeRegion` keys)

Top-level keys in `src/translations/<locale>/ressources.json`, used by `app/[locale]/ressources/articles/[slug]/page.tsx`. `References` is the H2 above the source list (the heading rendered empty before, axe "empty-heading"). `TableRegion` and `CodeRegion` name the keyboard-focusable scroll regions that `src/lib/markdownA11y.js` puts around Markdown tables and code blocks.

| Locale | References | TableRegion | CodeRegion |
|--------|------------|-------------|------------|
| en | Sources | Table, scrolls horizontally | Code example |
| fr | Sources | Tableau, défilement horizontal | Exemple de code |
| de | Quellen | Tabelle, horizontal scrollbar | Codebeispiel |
| es | Fuentes | Tabla con desplazamiento horizontal | Ejemplo de código |
| pt | Fontes | Tabela com rolagem horizontal | Exemplo de código |

### AI-agent use-case groups (`UseCases.Groups.<id>` in `ai-agents.json`)

Headings of the grouped use-case list on `app/[locale]/products/ai-agents/page.tsx`. The slugs of each group live in `src/data/agent-use-case-groups.json`; `scripts/ui-guards.test.js` checks that every `ai-agents` solution is in exactly one group and that each label exists in the five locales.

| id | en | fr | de | es | pt |
|----|----|----|----|----|----|
| finance | Finance and administration | Finance et administration | Finanzen und Administration | Finanzas y administración | Finanças e administração |
| documents | Documents, contracts and compliance | Documents, contrats et conformité | Dokumente, Verträge und Compliance | Documentos, contratos y cumplimiento | Documentos, contratos e conformidade |
| customers | Customers and sales | Clients et ventes | Kunden und Vertrieb | Clientes y ventas | Clientes e vendas |
| internal | Internal teams and research | Équipes internes et recherche | Interne Teams und Recherche | Equipos internos e investigación | Equipas internas e investigação |

### Page FAQ (`Faq` key) and article FAQ (`faq` field)

`Faq` in `src/translations/<locale>/{ai-agents,word-addin,outlook-addin,swiss-gpt,ai-consulting,microsoft-consulting,contact}.json`, shape `{ "Title": "...", "Items": [ { "Question": "...", "Answer": "..." } ] }` (3 to 12 items since 25.12.2026: the specialist questions moved off the home page live there). Rendered by `src/components/seo/PageFaq.tsx`, which outputs the visible block (H2 title, H3 questions) and the FAQPage JSON-LD from the same strings.

Each article in `ressources.json` has a `faq` array `[ { "q": "...", "a": "..." } ]` (3 to 5 items) shown under the article with the existing `FAQ.Title` heading. Former `## FAQ` sections of the Markdown moved into this field. The article workflows (`scripts/ai-ressources-update.js`, `scripts/lib/articleRefresh.js`) generate and translate it.

| Locale | `Faq.Title` |
|--------|-------------|
| en | Frequently asked questions |
| fr | Questions fréquentes |
| de | Häufige Fragen |
| es | Preguntas frecuentes |
| pt | Perguntas frequentes |

Checked by `src/lib/faq-content.test.ts` (counts, JSON-LD = visible text, no dashes or Markdown, U+202F in French).

### Pass 3 (25.12.2026)

- Home FAQ (`faq.json`): `Question1`–`Question10` / `Answer1`–`Answer10` (buying questions only; `app/[locale]/page.tsx` reads 10). The other 15 questions moved to the `Faq.Items` of `swiss-gpt`, `ai-consulting`, `ai-agents`, `word-addin` and `microsoft-consulting` (two replaced the shorter answers of the same questions on `ai-consulting`). Guard: `src/lib/faq-content.test.ts`.
- `ai-consulting.json` and `microsoft-consulting.json`: `CTA.Button`, label of the contact buttons that were hard-coded per locale in the page (`ctaBtn`).

| Locale | `ai-consulting` `CTA.Button` | `microsoft-consulting` `CTA.Button` |
|--------|------------------------------|-------------------------------------|
| en | Discuss Your AI Project | Schedule Consultation |
| fr | Discuter de votre projet IA | Planifier une consultation |
| de | Ihr KI-Projekt besprechen | Beratung vereinbaren |
| es | Hablar de su proyecto de IA | Programar consulta |
| pt | Discutir seu projeto de IA | Agendar consulta |

- `swiss-gpt.json`: `UseCases.Title`, heading of the links to the Swiss GPT solution pages.

| Locale | `UseCases.Title` |
|--------|------------------|
| en | Swiss GPT use cases |
| fr | Exemples d'usage de Swiss GPT |
| de | Anwendungsbeispiele für Swiss GPT |
| es | Ejemplos de uso de Swiss GPT |
| pt | Exemplos de utilização do Swiss GPT |

The labels of the AI agents and Swiss GPT contact buttons now come from `commercial.json` `Offer.Button`. Every contact button label is resolved in every locale by `scripts/commercial-journey.test.js` (no « démo »).

## Visitor review, 2026-12-25

- All five `swiss-gpt.json` files use `Deployment.Managed`, `ManagedText`, `Custom`, `CustomText` and `Search` under `Deployment` for the hosting comparison and external search disclosure.
- The home FAQ renders the fixed term in `Answer8` with `fillCommercial` before passing the answer to both the page and FAQ schema.
- Local contact labels include `followUp` and `emailAlternative`. The article guide labels include `copy`, `copied` and `error` for the CSV action.
