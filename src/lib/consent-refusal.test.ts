/**
 * Guard: « Refuser » is fully effective (DECISIONS.md 23.11.2026: ignoring
 * the banner counts as acceptance, only « Refuser » stops measurement).
 * - the AI-assistant referral (window.__aiSource, ai_source session entry)
 *   and the first-touch UTM values never reach generate_lead after a refusal;
 * - a refusal that cannot be stored (cookies and localStorage blocked) still
 *   holds for the current document;
 * - the ?sujet= intent is reported only under consent and while the visitor
 *   kept the prefilled subject;
 * - the deferred PostHog loader drops its landing snapshot on refusal.
 * The analytics event is intercepted exactly as gtag receives it.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, test } from "node:test";

import { trackEvent } from "./analytics.ts";
import { recordAttributionPage, resetAttributionForTests, syncAttributionStorage } from "./attribution.ts";
import { AI_SOURCE_KEY, hasEffectiveConsent, saveConsentChoice } from "./consent-mode.ts";
import { buildContactPayload, createContactSubmitter, readSubmissionContext } from "./contact-submit.ts";
import { landingPageview, pendingLandingForTests, startPostHogAfterLoad } from "./posthog-lazy.ts";

type Store = Map<string, string>;
const storage = (store: Store) => ({
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
});
const blocked = () => {
  const boom = () => {
    throw new Error("storage blocked");
  };
  return { getItem: boom, setItem: boom, removeItem: boom };
};

let session: Store;
let local: Store;
let gtagCalls: unknown[][];
let listeners: Map<string, (() => void)[]>;

function browser(href: string, opts: { storageBlocked?: boolean; aiSource?: string } = {}) {
  const url = new URL(href);
  const g = globalThis as Record<string, unknown>;
  let cookie = "";
  listeners = new Map();
  const win: Record<string, unknown> = {
    location: { href, pathname: url.pathname, origin: url.origin, search: url.search, hostname: url.hostname },
    sessionStorage: opts.storageBlocked ? blocked() : storage(session),
    localStorage: opts.storageBlocked ? blocked() : storage(local),
    gtag: (...args: unknown[]) => void gtagCalls.push(args),
    addEventListener: (type: string, fn: () => void) => {
      listeners.set(type, [...(listeners.get(type) || []), fn]);
    },
    removeEventListener: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
  };
  if (opts.aiSource) {
    win.__aiSource = opts.aiSource;
    if (!opts.storageBlocked) session.set(AI_SOURCE_KEY, opts.aiSource);
  }
  g.window = win;
  g.document = {
    referrer: "https://chatgpt.com/",
    readyState: "loading",
    get cookie() {
      return cookie;
    },
    set cookie(value: string) {
      // Cookies blocked: writes are lost.
      if (!opts.storageBlocked) cookie = value.split(";")[0];
    },
  };
  Object.defineProperty(globalThis, "navigator", {
    value: { cookieEnabled: !opts.storageBlocked },
    configurable: true,
    writable: true,
  });
  return win;
}

/** Same reaction as AttributionTracker to cookie-consent-changed. */
function consentChanged() {
  syncAttributionStorage(hasEffectiveConsent());
  for (const fn of listeners.get("cookie-consent-changed") || []) fn();
}

function leadEvent(): Record<string, unknown> {
  const call = gtagCalls.find((c) => c[0] === "event" && c[1] === "generate_lead");
  assert.ok(call, "generate_lead sent to gtag");
  return call![2] as Record<string, unknown>;
}

const CAMPAIGN = "https://houle.ai/fr/?utm_source=chatgpt.com&utm_campaign=launch";

beforeEach(() => {
  session = new Map();
  local = new Map();
  gtagCalls = [];
  resetAttributionForTests();
});

test("default: generate_lead carries the AI referral and the first-touch UTM values", () => {
  browser(CAMPAIGN, { aiSource: "chatgpt" });
  recordAttributionPage("/fr/", hasEffectiveConsent());
  trackEvent("generate_lead", { lead_name: "houle_contact_form" });
  const params = leadEvent();
  assert.equal(params.ai_source, "chatgpt");
  assert.equal(params.lead_utm_source, "chatgpt.com");
  assert.equal(params.lead_utm_campaign, "launch");
});

test("refusal: both copies of the AI referral are wiped and generate_lead carries no referral", () => {
  const win = browser(CAMPAIGN, { aiSource: "chatgpt" });
  recordAttributionPage("/fr/", hasEffectiveConsent());
  saveConsentChoice("minimal");
  consentChanged();
  assert.equal(win.__aiSource, undefined, "window.__aiSource cleared");
  assert.equal(session.has(AI_SOURCE_KEY), false, "ai_source session entry cleared");
  trackEvent("generate_lead", { lead_name: "houle_contact_form" });
  const params = leadEvent();
  assert.equal("ai_source" in params, false);
  assert.deepEqual(Object.keys(params).filter((k) => k.startsWith("lead_utm_")), []);
  assert.equal(params.lead_name, "houle_contact_form");
});

test("refusal stored by another tab, no event here: generate_lead re-checks consent", () => {
  browser(CAMPAIGN, { aiSource: "chatgpt" });
  recordAttributionPage("/fr/", hasEffectiveConsent());
  local.set("cookieConsent", "minimal");
  (globalThis as { document: { cookie: string } }).document.cookie = "cookieConsent=minimal";
  trackEvent("generate_lead", { lead_name: "houle_contact_form" });
  const params = leadEvent();
  assert.equal("ai_source" in params, false);
  assert.equal("lead_utm_source" in params, false);
});

test("storage blocked: a refusal that cannot be stored still holds for this document", async () => {
  browser(CAMPAIGN, { storageBlocked: true, aiSource: "chatgpt" });
  recordAttributionPage("/fr/", hasEffectiveConsent());
  assert.equal(hasEffectiveConsent(), true);
  saveConsentChoice("minimal");
  assert.equal(hasEffectiveConsent(), false, "in-memory refusal consulted before storage");
  consentChanged();
  // The form's own serialisation and lead event.
  const typed = { name: "Ada", email: "ada@example.ch", message: "Bonjour", consent: true, context: "Swiss GPT", intent: "swiss-gpt" };
  const ctx = readSubmissionContext();
  assert.equal(ctx.consented, false);
  const payload = buildContactPayload(typed, ctx);
  assert.deepEqual(
    ["pageUrl", "landingPage", "firstReferrer", "utm", "gclid", "pagesViewed", "gaClientId"].filter((k) => k in payload),
    [],
  );
  const submit = createContactSubmitter({
    fetchImpl: (async () => new Response("{}", { status: 200 })) as unknown as typeof fetch,
    track: trackEvent,
    readContext: readSubmissionContext,
    formLocation: () => "/fr/contact/",
  });
  assert.equal(await submit(typed), "success");
  const params = leadEvent();
  assert.equal("intent" in params, false);
  assert.equal("ai_source" in params, false);
  assert.equal("lead_utm_source" in params, false);
});

test("accepting again in the same document restores measurement", () => {
  browser(CAMPAIGN, { storageBlocked: true });
  saveConsentChoice("minimal");
  assert.equal(hasEffectiveConsent(), false);
  saveConsentChoice("accepted");
  assert.equal(hasEffectiveConsent(), true);
});

test("intent: reported only under consent and while the prefilled subject is kept", async () => {
  browser("https://houle.ai/fr/contact/?sujet=swiss-gpt");
  const events: Record<string, string>[] = [];
  const make = (consented: boolean) =>
    createContactSubmitter({
      fetchImpl: (async () => new Response("{}", { status: 200 })) as unknown as typeof fetch,
      track: (name, params) => void (name === "generate_lead" && events.push(params)),
      readContext: () => ({ consented, attribution: null, pageUrl: "" }),
      formLocation: () => "/fr/contact/",
    });
  const base = { name: "Ada", email: "ada@example.ch", message: "Bonjour", consent: true, intent: "swiss-gpt" };
  await make(true)({ ...base, context: "Swiss GPT" });
  await make(true)({ ...base, context: "   " });
  await make(true)({ ...base });
  await make(false)({ ...base, context: "Swiss GPT" });
  assert.deepEqual(
    events.map((e) => e.intent),
    ["swiss-gpt", undefined, undefined, undefined],
  );
});

test("the form drops a stale intent: cleared subject, and « send another » after a success", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "src/components/ui/contact-form.tsx"), "utf8");
  assert.match(src, /\.\.\.\(intent && context \? \{ intent: intent\.intent \} : \{\}\)/);
  assert.match(src, /form\.reset\(defaultValues\);\s*\n(\s*\/\/[^\n]*\n)*\s*setIntent\(null\);/);
});

test("PostHog: no landing pageview after a refusal", () => {
  const snap = { url: "https://houle.ai/fr/?utm_source=google&utm_campaign=x", referrer: "https://www.google.com/" };
  assert.deepEqual(landingPageview(snap, "https://houle.ai/fr/contact/", true), {
    $current_url: snap.url,
    $referrer: snap.referrer,
    utm_source: "google",
    utm_campaign: "x",
  });
  assert.equal(landingPageview(snap, "https://houle.ai/fr/contact/", false), null, "refused");
  assert.equal(landingPageview(snap, snap.url, true), null, "still on the landing page");
  assert.equal(landingPageview(null, "https://houle.ai/fr/", true), null);
});

test("PostHog: the pending landing snapshot is discarded when the visitor refuses before the library loads", () => {
  browser("https://houle.ai/fr/?utm_source=google");
  startPostHogAfterLoad();
  assert.equal(pendingLandingForTests()?.url, "https://houle.ai/fr/?utm_source=google");
  saveConsentChoice("minimal");
  consentChanged();
  assert.equal(pendingLandingForTests(), null);
  const lazy = fs.readFileSync(path.join(process.cwd(), "src/lib/posthog-lazy.ts"), "utf8");
  assert.match(lazy, /landingPageview\(landing, window\.location\.href, hasEffectiveConsent\(\)\)/, "consent re-checked before the replay");
});
