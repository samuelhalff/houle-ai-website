#!/usr/bin/env node
/**
 * Commercial journey guard: offer pages reach /contact only through the
 * shared ContactCta (one interactive element, tracked, carrying the offer
 * intent), the first action of each offer page sits next to its price or
 * quotation basis and next step, AI consulting has an action in the hero
 * and after the pilot explanation, and the intent reaches the contact form.
 */
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadTs } = require("./lib/loadTs");

const ROOT = path.resolve(__dirname, "..");
const LOCALES = ["fr", "en", "de", "es", "pt"];
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const intents = loadTs(path.join(ROOT, "src/data/contact-intents.ts"));

/** Offer pages and the intent their contact actions must carry. */
const OFFER_PAGES = {
  "app/[locale]/products/ai-agents/page.tsx": "ai-agents",
  "app/[locale]/products/chat-website/page.tsx": "chat-website",
  "app/[locale]/products/swiss-gpt/page.tsx": "swiss-gpt",
  "app/[locale]/products/word-addin/page.tsx": "word-addin",
  "app/[locale]/products/outlook-addin/page.tsx": "outlook-addin",
  "app/[locale]/services/ai-consulting/page.tsx": "ai-consulting",
  "app/[locale]/services/microsoft-consulting/page.tsx": "microsoft-consulting",
};
const ALL_PAGES = [...Object.keys(OFFER_PAGES), "app/[locale]/page.tsx", "app/[locale]/products/page.tsx", "app/[locale]/services/page.tsx"];
const ctaTags = (src) => [...src.matchAll(/<ContactCta\b([^>]*)>/g)].map((m) => m[1]);
const NESTED_BUTTON = /<(Link|TrackedLink|a)\b[^>]*>\s*(\{\/\*[\s\S]*?\*\/\}\s*)?<Button\b/;

/** Local components a page renders (@/src/components/...), followed one level deep. */
function importedComponents(file) {
  const out = [];
  for (const m of read(file).matchAll(/from\s+["']@\/(src\/components\/[^"']+)["']/g)) {
    for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) {
      const candidate = m[1] + ext;
      if (fs.existsSync(path.join(ROOT, candidate))) {
        out.push(candidate);
        break;
      }
    }
  }
  return out;
}

describe("contact actions", () => {
  for (const file of ALL_PAGES) {
    it(`${file}: no <button> inside a link, no raw contact link`, () => {
      const src = read(file);
      assert.doesNotMatch(src, NESTED_BUTTON, "a <Button> nested in a link creates two interactive elements");
      assert.doesNotMatch(src, /href=\{?[`"][^`"]*\/contact\//, "contact links go through ContactCta");
    });
  }

  // Resources hub and article pages: their closing contact panel too (after2 scorings, 25.12.2026).
  for (const file of ["app/[locale]/ressources/page.tsx", "app/[locale]/ressources/articles/[slug]/page.tsx", "app/[locale]/ressources/articles/components/ContactSection.tsx", "app/[locale]/solutions/[useCase]/page.tsx"]) {
    it(`${file}: no <button> inside a link`, () => {
      assert.doesNotMatch(read(file), NESTED_BUTTON, "a <Button> nested in a link creates two interactive elements");
    });
  }

  const components = [...new Set(ALL_PAGES.flatMap(importedComponents))];
  it("the pages' own components are followed (sticky mobile CTA included)", () => {
    assert.ok(components.includes("src/components/StickyMobileCta.tsx"), components.join(", "));
  });
  for (const file of components) {
    it(`${file}: no <button> inside a link`, () => {
      assert.doesNotMatch(read(file), NESTED_BUTTON, "a <Button> nested in a link creates two interactive elements");
    });
  }

  for (const [file, intent] of Object.entries(OFFER_PAGES)) {
    it(`${file}: tracked actions carry the "${intent}" intent, first one next to its offer note`, () => {
      const src = read(file);
      const tags = ctaTags(src);
      assert.ok(tags.length > 0, "no ContactCta");
      for (const attrs of tags) {
        assert.match(attrs, /cta="[a-z_]+"/, "missing cta event name");
        assert.match(attrs, new RegExp(`intent="(${intent}|ai-pilot)"`), "wrong or missing intent");
      }
      const first = src.indexOf("<ContactCta");
      const note = src.indexOf("<OfferNote");
      assert.ok(note > first, "no OfferNote after the first ContactCta");
      const between = src.slice(first, note);
      assert.ok(between.split("\n").length < 12, "OfferNote must sit next to the first action");
    });
  }

  it("cta event names are unique across pages", () => {
    const names = ALL_PAGES.flatMap((f) => ctaTags(read(f)).map((a) => a.match(/cta="([^"]+)"/)[1]));
    assert.equal(new Set(names).size, names.length, names.join(", "));
  });

  it("AI consulting: action in the hero and right after the pilot explanation", () => {
    const src = read("app/[locale]/services/ai-consulting/page.tsx");
    const hero = src.indexOf('cta="service_hero_contact_ai"');
    const heroEnd = src.indexOf("</PageHero>");
    assert.ok(hero > 0 && hero < heroEnd, "hero action");
    const approach = src.indexOf("{/* Approach */}");
    const pilot = src.indexOf('cta="service_after_pilot_contact_ai"');
    const nextSection = src.indexOf("<Reveal>", src.indexOf("</Reveal>", approach) + 1);
    assert.ok(pilot > approach && pilot < src.indexOf("</Reveal>", nextSection), "action after the pilot explanation");
  });

  it("the shared CTA renders one tracked link styled as a button", () => {
    const src = read("src/components/site/contact-cta.tsx");
    assert.match(src, /<Button\s+asChild/);
    assert.match(src, /<TrackedLink[^>]*cta=\{cta\}[^>]*href=\{contactHref\(locale, intent\)\}/);
  });
});

describe("intent to contact form", () => {
  it("builds and parses intent URLs", () => {
    assert.equal(intents.contactHref("fr", "ai-agents"), "/fr/contact/?sujet=ai-agents");
    assert.equal(intents.contactHref("en"), "/en/contact/");
    assert.equal(intents.parseIntent("?sujet=chat-website"), "chat-website");
    assert.equal(intents.parseIntent("?sujet=unknown"), null);
    assert.equal(intents.parseIntent(""), null);
  });

  for (const locale of LOCALES) {
    it(`${locale}: every intent has a label, the field has a label and hint, offer notes exist`, () => {
      const copy = JSON.parse(read(`src/translations/${locale}/commercial.json`));
      for (const intent of intents.CONTACT_INTENTS) assert.ok(copy.Intents[intent], `${locale}: ${intent}`);
      assert.ok(copy.Context.Label && copy.Context.Hint);
      for (const k of ["QuoteBasis", "NextStep", "ChatPrice", "ChatNextStep", "PilotTitle", "PilotText", "PilotButton"]) {
        assert.ok(copy.Offer[k], `${locale}: Offer.${k}`);
      }
      const ctx = intents.intentContext(locale, "?sujet=swiss-gpt");
      assert.equal(ctx.value, copy.Intents["swiss-gpt"]);
    });
  }

  it("the contact form prefills an editable context field and sends it", () => {
    const src = read("src/components/ui/contact-form.tsx");
    assert.match(src, /intentContext\(/);
    assert.match(src, /name="context"/);
    assert.match(src, /\.\.\.\(context \? \{ context \} : \{\}\)/, "context travels with the submission");
    assert.doesNotMatch(src, /name="context"[^>]*readOnly/, "the field stays editable");
  });
});

/**
 * Pass 2 (25.12.2026): what the contact journey promises. The offer pages'
 * action says what happens (the contact form, not a demo), the contact page
 * shows the next step of the intent the visitor came with (same commercial.json
 * key as the offer page), the first call is free, pilots are conditional,
 * and the privacy disclosure links the policy.
 */
describe("next step per intent", () => {
  const PILOT = /pilote|pilot|piloto/i;
  for (const locale of LOCALES) {
    it(`${locale}: every intent shows an existing next step, only ai-pilot a pilot`, () => {
      const copy = JSON.parse(read(`src/translations/${locale}/commercial.json`));
      for (const intent of intents.CONTACT_INTENTS) {
        const key = intents.INTENT_NEXT_STEP[intent];
        assert.ok(copy.Offer[key], `${locale}: Offer.${key} for ${intent}`);
        const ctx = intents.intentContext(locale, `?sujet=${intent}`);
        assert.equal(ctx.nextStep, copy.Offer[key]);
        assert.equal(PILOT.test(ctx.nextStep), intent === "ai-pilot", `${locale} ${intent}: pilot promise`);
      }
      assert.equal(intents.INTENT_NEXT_STEP["chat-website"], "ChatNextStep");
    });
  }

  it("offer pages show the same next-step key as the contact page for their intent", () => {
    for (const [file, intent] of Object.entries(OFFER_PAGES)) {
      const src = read(file);
      const key = intents.INTENT_NEXT_STEP[intent];
      for (const m of src.matchAll(/next=\{\w+\("Offer\.(\w+)"\)/g)) assert.equal(m[1], key, `${file}: Offer.${m[1]} vs contact Offer.${key}`);
    }
  });

  it("the contact form displays the intent's next step", () => {
    assert.match(read("src/components/ui/contact-form.tsx"), /\{intent\.nextStep\}/);
  });

  it("the contact subtitle, FAQ and ai-pilot form all leave the pilot conditional", () => {
    const page = read("app/[locale]/contact/page.tsx");
    const conditional = {
      en: /whether a [^.]*pilot makes sense/i,
      fr: /si un [^.]*pilote [^.]*(est utile|a du sens)/i,
      de: /ob ein [^.]*pilot[^.]*sinnvoll ist/i,
      es: /si un [^.]*piloto [^.]*tiene sentido/i,
      pt: /se um [^.]*piloto [^.]*faz sentido/i,
    };
    for (const locale of LOCALES) {
      const localized = page.split(`\n  ${locale}: {`)[1].split("\n  },")[0];
      const subtitle = localized.match(/subtitle:\s*"([^"]+)"/)?.[1];
      const contact = JSON.parse(read(`src/translations/${locale}/contact.json`));
      const next = intents.intentContext(locale, "?sujet=ai-pilot").nextStep;
      for (const text of [subtitle, contact.Faq.Items[2].Answer, next]) {
        assert.match(text, conditional[locale], `${locale}: ${text}`);
      }
    }
  });

  it("the booking block displays the free first call from the home metadata", () => {
    const page = read("app/[locale]/contact/page.tsx");
    const promises = { fr: "Premier appel gratuit.", en: "Free first call.", de: "Erstes Gespräch gratis.", es: "Primera llamada gratis.", pt: "Primeiro contato grátis." };
    for (const locale of LOCALES) {
      const meta = JSON.parse(read(`src/translations/${locale}/metadata.json`));
      assert.ok(meta.pages["/"].description.endsWith(promises[locale]), locale);
      const localized = page.split(`\n  ${locale}: {`)[1].split("\n  },")[0];
      assert.ok(localized.includes(`callTitle: "${promises[locale]}"`), locale);
    }
    assert.match(page, /strings\.callTitle[\s\S]{0,600}channel="booking"/);
  });

  it("no contact button is labelled as a demo: every rendered label, every page, every locale", () => {
    // Resolves what each <ContactCta> actually renders: translation calls,
    // local variables ({ctaBtn}) and per-locale copy objects ({t.ctaPrimary}).
    // Anything the guard cannot resolve fails, so a new label form is never skipped.
    const DEMO = /d[eé]mo/i;
    const files = [];
    (function walk(dir) {
      for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(rel);
        else if (/\.tsx$/.test(e.name) && read(rel).includes("<ContactCta")) files.push(rel);
      }
    })("app");
    assert.ok(files.length >= 8, `pages with ContactCta: ${files.length}`);
    const lookup = (locale, ns, key) => {
      const p = `src/translations/${locale}/${ns}.json`;
      return key.split(".").reduce((o, k) => (o == null ? o : o[k]), JSON.parse(read(p)));
    };
    let checked = 0;
    for (const file of files) {
      const src = read(file);
      const ns = {};
      for (const m of src.matchAll(/const (\w+) = (?:await )?getTranslations\([^,]+,\s*"([\w-]+)"\)/g)) ns[m[1]] = m[2];
      for (const m of src.matchAll(/const (\w+) = \(key[^)]*\) =>[^;]*?\b(\w+)\(key\)/g)) if (ns[m[2]]) ns[m[1]] = ns[m[2]];
      const labelsOf = (expr, depth = 0) => {
        const out = [];
        let rest = expr;
        for (const m of expr.matchAll(/\b(\w+)\("([A-Za-z.]+)"\)/g)) {
          assert.ok(ns[m[1]], `${file}: unknown translator ${m[1]}()`);
          for (const locale of LOCALES) {
            const v = lookup(locale, ns[m[1]], m[2]);
            assert.equal(typeof v, "string", `${file}: ${ns[m[1]]}:${m[2]} missing in ${locale}`);
            out.push([locale, v]);
          }
          rest = rest.replace(m[0], "");
        }
        for (const m of rest.matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`/g)) out.push(["literal", m[1] ?? m[2] ?? m[3]]);
        rest = rest.replace(/"[^"]*"|'[^']*'|`[^`]*`/g, "");
        for (const m of rest.matchAll(/\{\s*(\w+)\.(\w+)\s*\}/g)) {
          const values = [...src.matchAll(new RegExp(`\\b${m[2]}:\\s*"([^"]+)"`, "g"))].map((v) => ["copy", v[1]]);
          assert.ok(values.length >= LOCALES.length, `${file}: ${m[1]}.${m[2]} has ${values.length} values`);
          out.push(...values);
          rest = rest.replace(m[0], "");
        }
        for (const m of rest.matchAll(/\{\s*(\w+)\s*\}/g)) {
          assert.ok(depth < 3, `${file}: label ${m[1]} nested too deep`);
          const def = src.match(new RegExp(`const ${m[1]}\\s*=([\\s\\S]*?);\\n`));
          assert.ok(def, `${file}: cannot resolve the label {${m[1]}}`);
          const inner = labelsOf(def[1], depth + 1);
          assert.ok(inner.length > 0, `${file}: {${m[1]}} resolves to no label`);
          out.push(...inner);
          rest = rest.replace(m[0], "");
        }
        return out;
      };
      for (const m of src.matchAll(/<ContactCta\b[^>]*>([\s\S]*?)<\/ContactCta>/g)) {
        const labels = labelsOf(m[1]);
        assert.ok(labels.length > 0, `${file}: unresolved contact label ${m[1].trim()}`);
        // Plain JSX text around the expressions (« Démo {ctaBtn} ») is part of the label too.
        labels.push(["jsx-text", m[1].replace(/\{[^}]*\}/g, " ")]);
        for (const [locale, v] of labels) {
          assert.doesNotMatch(v, DEMO, `${file} (${locale}): contact button labelled "${v}"`);
          checked++;
        }
      }
    }
    assert.ok(checked >= 60, `labels checked: ${checked}`);
    for (const locale of LOCALES) {
      for (const n of ["swiss-gpt", "word-addin", "outlook-addin", "ai-agents"]) {
        const cta = JSON.parse(read(`src/translations/${locale}/${n}.json`)).CTA ?? {};
        assert.equal(cta.Demo, undefined, `${locale}/${n}: CTA.Demo`);
      }
    }
  });

  it("contact page: a booking shortcut precedes the form, full contact options follow", () => {
    const page = read("app/[locale]/contact/page.tsx");
    const body = page.slice(page.indexOf("export default async function ContactPage"));
    const form = body.indexOf("<ContactForm");
    assert.ok(body.indexOf('channel="booking"') > 0 && body.indexOf('channel="booking"') < form);
    for (const channel of ['channel="booking"', 'channel="whatsapp"', 'channel="email"']) {
      assert.ok(form > 0 && form < body.lastIndexOf(channel), `form before ${channel}`);
    }
  });

  it("contact form: the privacy disclosure links the privacy policy in every locale", () => {
    assert.match(read("src/components/ui/contact-form.tsx"), /privacyNotice\(strings\.labels\.attributionNotice, strings\.labels\.privacyLink, `\/\$\{locale\}\/legal\/privacy\/`\)/);
    const page = read("app/[locale]/contact/page.tsx");
    const notices = [...page.matchAll(/attributionNotice:\s*\n?\s*"([^"]+)",\s*\n\s*privacyLink: "([^"]+)"/g)];
    assert.equal(notices.length, LOCALES.length, "each locale has attributionNotice followed by privacyLink");
    for (const [, notice, link] of notices) assert.ok(notice.includes(link), `"${link}" not in the notice`);
  });
});

describe("after2 scorings (25.12.2026): consistency and usability", () => {
  const { loadTs } = require("./lib/loadTs");
  it("one product name: Swiss GPT everywhere (menus, solutions hub)", () => {
    const { CATALOGUE } = loadTs(path.join(ROOT, "src/lib/catalogue.ts"));
    const entry = CATALOGUE.find((e) => e.id === "swiss-gpt");
    for (const locale of LOCALES) assert.equal(entry.title[locale], "Swiss GPT", locale);
    assert.doesNotMatch(read("app/[locale]/solutions/page.tsx"), /"swiss-gpt": "(?!Swiss GPT")/);
  });

  it("the Swiss GPT page links its solution pages", () => {
    const src = read("app/[locale]/products/swiss-gpt/page.tsx");
    assert.match(src, /entry\[1\]\?\.product === "swiss-gpt"/);
    assert.match(src, /href=\{`\$\{localePrefix\}\/solutions\/\$\{slug\}\/`\}/);
    for (const locale of LOCALES) {
      assert.ok(JSON.parse(read(`src/translations/${locale}/swiss-gpt.json`)).UseCases.Title, locale);
      const sols = Object.entries(JSON.parse(read(`src/translations/${locale}/solutions.json`))).filter(([, s]) => s && s.product === "swiss-gpt" && s.hero);
      assert.ok(sols.length >= 2, `${locale}: Swiss GPT solutions`);
    }
  });

  it("the AI agents hero links to the four-step explanation", () => {
    const page = read("app/[locale]/products/ai-agents/page.tsx");
    assert.match(page, /<a href="#how"[^>]*>\{t\("How\.Title"\)/);
    const section = page.match(/<section id="how"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? "";
    assert.match(section, /t\("How\.Title"\)/);
    assert.match(section, /"Perceive", "Reason", "Act", "Review"/);
  });

  it("the quote case and both templates can be reached in every language", () => {
    const { QUOTE_CASE_SLUG } = loadTs(path.join(ROOT, "src/data/evidence.ts"));
    const { filterRedirectedArticles } = loadTs(path.join(ROOT, "src/lib/redirectedArticles.ts"));
    const { GUIDE_SLUGS } = loadTs(path.join(ROOT, "src/lib/article-guides.ts"));
    for (const locale of LOCALES) {
      const { Articles } = JSON.parse(read(`src/translations/${locale}/ressources.json`));
      const live = filterRedirectedArticles(locale, Articles);
      for (const slug of [QUOTE_CASE_SLUG, ...Object.values(GUIDE_SLUGS)]) {
        assert.ok(live.some((a) => a.slug === slug && a.content), `${locale}: ${slug}`);
      }
    }
    const hub = read("app/[locale]/ressources/page.tsx");
    assert.match(hub, /<QuoteCaseLink locale=/);
    assert.match(hub, /GUIDE_SLUGS\[id\].*#template/);
    assert.match(read("src/components/site/quote-workflow.tsx"), /<QuoteCaseLink locale=/);
  });

  it("WhatsApp prefill names the offer or article", () => {
    const { getWhatsAppLink } = loadTs(path.join(ROOT, "src/lib/whatsapp.ts"));
    for (const locale of LOCALES) {
      const text = decodeURIComponent(getWhatsAppLink(locale, "Swiss GPT").split("text=")[1]);
      assert.match(text, /Swiss GPT/, locale);
      assert.doesNotMatch(decodeURIComponent(getWhatsAppLink(locale).split("text=")[1]), /undefined/);
    }
    assert.match(read("app/[locale]/layout.tsx"), /<WhatsAppButton locale=\{activeLocale\} subjects=\{whatsappSubjects\} \/>/);
    assert.match(read("src/components/WhatsAppButton.tsx"), /getWhatsAppLink\(locale, subject\)/);
    assert.match(read("app/[locale]/ressources/articles/[slug]/page.tsx"), /getWhatsAppLink\(locale, article\.title\)/);
  });

  it("contact form: required enquiry fields first, optional attribution before consent and submit", () => {
    const src = read("src/components/ui/contact-form.tsx");
    const at = (n) => src.indexOf(`          name="${n}"`);
    assert.ok(at("name") < at("email") && at("email") < at("message") && at("message") < at("company") && at("company") < at("phone"));
    assert.ok(at("phone") < at("foundVia") && at("foundVia") < at("consent"));
    assert.ok(at("consent") < src.indexOf('type="submit"'));
    assert.match(src, /labels\.followUp[\s\S]*mailto:[\s\S]*type="submit"/);
    assert.match(src, /messageGuide[\s\S]*<Textarea/);
    // Each FormControl (a Slot) wraps exactly one control, or the page throws
    // React.Children.only at render (25.12.2026: a bad reorder nested fields).
    const controls = [...src.matchAll(/<FormControl>([\s\S]*?)<\/FormControl>/g)].map((m) => m[1]);
    assert.equal(controls.length, (src.match(/<FormControl>/g) || []).length);
    for (const inner of controls) {
      assert.doesNotMatch(inner, /<Form(Field|Item|Label|Message|Description)\b/, `FormControl wraps one control: ${inner.trim().slice(0, 60)}`);
      // Top-level elements = tags opened at the indentation of the first one.
      const lines = inner.split("\n").filter((l) => l.trim());
      const indent = lines[0].match(/^\s*/)[0].length;
      const tops = lines.filter((l) => l.match(/^\s*/)[0].length === indent && /^\s*<[A-Za-z]/.test(l));
      assert.equal(tops.length, 1, `FormControl wraps one element: ${inner.trim().slice(0, 60)}`);
    }
  });

  it("resources: the intro covers every topic, and the evaluation template table matches its CSV columns", () => {
    for (const locale of LOCALES) {
      const r = JSON.parse(read(`src/translations/${locale}/ressources.json`));
      assert.doesNotMatch(r.IntroText, /^(Articles|Artikel|Artículos|Artigos)\b.*Microsoft 365\.$/, `${locale}: intro limited to Microsoft 365`);
      const a = r.Articles.find((x) => x.slug === "evaluer-qualite-assistants-ia-tests-scoring-regression");
      const m = a.content.match(/```[a-z]*\n([^\n`]+)\n```\n\n(\|[^\n]+\|)\n/);
      assert.ok(m, `${locale}: template block`);
      const csv = m[1].split(",").length;
      const cols = m[2].split("|").length - 2;
      assert.equal(cols, csv, `${locale}: table has ${cols} columns, CSV ${csv}`);
    }
  });

  it("chat-managed website: a contact action right under the prices", () => {
    const src = read("app/[locale]/products/chat-website/page.tsx");
    const pricing = src.indexOf("{/* Pricing */}");
    const faq = src.indexOf("{/* FAQ */}");
    const cta = src.indexOf('cta="product_pricing_contact_chat_website"');
    assert.ok(pricing > 0 && cta > pricing && cta < faq, "pricing CTA between the prices and the FAQ");
  });
});
