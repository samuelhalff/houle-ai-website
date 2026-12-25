/**
 * Guard: « Refuser » is fully effective (DECISIONS.md 23.11.2026: ignoring
 * the banner counts as acceptance, only « Refuser » stops measurement).
 * - the AI-assistant referral (window.__aiSource, ai_source session entry)
 *   and the first-touch UTM values never reach generate_lead after a refusal;
 * - a refusal that cannot be stored (cookies and localStorage blocked) still
 *   holds for the current document;
 * - the ?sujet= intent is reported only under consent and while the visitor
 *   kept the prefilled subject;
 * - after a refusal GA and GTM receive nothing at all (default of
 *   25.12.2026: no cookieless pings); one gate at dispatch
 *   (src/lib/measurement-gate.ts): PostHog gets no intent, campaign,
 *   referral or URL query,
 *   including when the refusal happens while the form is being sent; PostHog
 *   keeps running with memory persistence and no replay (DECISIONS.md
 *   23.11.2026), attribution-bearing queued calls are dropped;
 * - the deferred PostHog loader drops its landing snapshot on refusal.
 * Events are intercepted exactly as gtag, the GTM layer and the PostHog
 * client receive them. Runs with and without the workflow's PostHog env.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, test } from "node:test";

import { trackEvent } from "./analytics.ts";
import { recordAttributionPage, resetAttributionForTests, syncAttributionStorage } from "./attribution.ts";
import { AI_SOURCE_KEY, hasEffectiveConsent, saveConsentChoice } from "./consent-mode.ts";
import { buildContactPayload, createContactSubmitter, readSubmissionContext } from "./contact-submit.ts";
import posthog, {
  beforeSend,
  landingPageview,
  pendingLandingForTests,
  pendingQueueForTests,
  resetPostHogForTests,
  setPostHogInstanceForTests,
  startPostHogAfterLoad,
} from "./posthog-lazy.ts";
import { gateMeasurement, isAttributionKey, stripAttributionProps } from "./measurement-gate.ts";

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
let gtmPushes: Record<string, unknown>[];
let phCaptured: [string, unknown][];
let phConfig: Record<string, unknown>[];
let phRecording: string[];
let listeners: Map<string, (() => void)[]>;
const posthogConfigured = Boolean(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN && process.env.NEXT_PUBLIC_POSTHOG_HOST);

/** Stand-in for the loaded PostHog library: records every capture. */
function fakePostHog() {
  const noop = () => undefined;
  setPostHogInstanceForTests({
    init: noop,
    capture: (event: string, props?: unknown) => void phCaptured.push([event, props]),
    identify: noop,
    reset: noop,
    captureException: noop,
    set_config: (config: Record<string, unknown>) => void phConfig.push(config),
    startSessionRecording: () => void phRecording.push("start"),
    stopSessionRecording: () => void phRecording.push("stop"),
    sessionRecordingStarted: () => phRecording.at(-1) === "start",
  });
}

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
    gtmDataLayer: gtmPushes,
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

/** « Refuser » (default of 25.12.2026): Google gets nothing, not even a cookieless ping. */
function assertNothingToGoogle(name: string) {
  assert.equal(gtagCalls.some((c) => c[0] === "event" && c[1] === name), false, `GA: no ${name} after « Refuser »`);
  assert.equal(gtmPushes.some((e) => e && (e as { event?: string }).event === name), false, `GTM: no ${name} after « Refuser »`);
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
  gtmPushes = [];
  phCaptured = [];
  phConfig = [];
  phRecording = [];
  resetAttributionForTests();
  resetPostHogForTests();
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
  assertNothingToGoogle("generate_lead");
});

test("refusal stored by another tab, no event here: generate_lead re-checks consent", () => {
  browser(CAMPAIGN, { aiSource: "chatgpt" });
  recordAttributionPage("/fr/", hasEffectiveConsent());
  local.set("cookieConsent", "minimal");
  (globalThis as { document: { cookie: string } }).document.cookie = "cookieConsent=minimal";
  trackEvent("generate_lead", { lead_name: "houle_contact_form" });
  assertNothingToGoogle("generate_lead");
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
  assertNothingToGoogle("generate_lead");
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

test("PostHog: on withdrawal only attribution-bearing queued calls are dropped; later calls are queued without attribution", () => {
  browser("https://houle.ai/fr/");
  posthog.capture("cta_click", { cta: "x", destination: "/fr/contact/?sujet=swiss-gpt" });
  posthog.capture("faq_open", { faq_question: "Où ?" });
  posthog.capture("generate_lead", { lead_name: "f", intent: "swiss-gpt" });
  assert.equal(pendingQueueForTests().length, 3);
  saveConsentChoice("minimal");
  consentChanged();
  assert.deepEqual(pendingQueueForTests().map(([, args]) => args[0]), ["faq_open"], "attribution-bearing calls dropped");
  posthog.capture("cta_click", { cta: "y", destination: "/fr/contact/?sujet=ai-agents#f", utm_source: "x" });
  assert.deepEqual(pendingQueueForTests().at(-1)![1], ["cta_click", { cta: "y", destination: "/fr/contact/" }]);
  resetPostHogForTests();
  startPostHogAfterLoad();
  assert.equal(pendingLandingForTests(), null, "no landing snapshot after a refusal");
});

test("PostHog after « Refuser »: memory persistence, no replay, events without attribution", () => {
  browser("https://houle.ai/fr/");
  fakePostHog();
  posthog.capture("cta_click", { cta: "before", destination: "/fr/contact/?sujet=swiss-gpt" });
  saveConsentChoice("minimal");
  consentChanged();
  assert.deepEqual(phConfig.at(-1), { persistence: "memory" }, "memory persistence");
  assert.notEqual(phRecording.at(-1), "start", "no replay");
  posthog.capture("cta_click", { cta: "after", destination: "/fr/contact/?sujet=swiss-gpt", gclid: "g" });
  assert.deepEqual(phCaptured, [
    ["cta_click", { cta: "before", destination: "/fr/contact/?sujet=swiss-gpt" }],
    ["cta_click", { cta: "after", destination: "/fr/contact/" }],
  ]);
  // Automatic events (pageviews, autocapture) are stripped in before_send.
  const timestamp = new Date(0);
  const automatic = {
    event: "$pageview",
    timestamp,
    properties: {
      $current_url: "https://houle.ai/fr/?utm_source=chatgpt.com&gclid=abc",
      $pathname: "/fr/",
      $referrer: "https://chatgpt.com/",
      $referring_domain: "chatgpt.com",
      utm_source: "chatgpt.com",
      gclid: "abc",
      $session_entry_referrer: "https://chatgpt.com/",
      $session_entry_url: "https://houle.ai/fr/?utm_source=chatgpt.com",
    },
    $set_once: { $initial_referrer: "https://chatgpt.com/", $initial_utm_source: "chatgpt.com", $initial_current_url: "https://houle.ai/fr/?utm_source=x" },
  };
  assert.deepEqual(beforeSend(automatic), {
    event: "$pageview",
    timestamp,
    properties: { $current_url: "https://houle.ai/fr/", $pathname: "/fr/", $session_entry_url: "https://houle.ai/fr/" },
    $set_once: { $initial_current_url: "https://houle.ai/fr/" },
  });
  assert.equal(beforeSend(automatic)!.timestamp, timestamp, "timestamps kept as they are");
  saveConsentChoice("accepted");
  assert.deepEqual(beforeSend(automatic), automatic, "full event under consent");
});

test("one gate at dispatch: CTA click after « Refuser » carries no ?sujet=, to GA or PostHog", () => {
  browser("https://houle.ai/fr/products/swiss-gpt/");
  fakePostHog();
  trackEvent("cta_click", { cta: "hero", destination: "/fr/contact/?sujet=swiss-gpt" });
  saveConsentChoice("minimal");
  consentChanged();
  trackEvent("cta_click", { cta: "hero", destination: "/fr/contact/?sujet=swiss-gpt#form" });
  const clicks = gtagCalls.filter((c) => c[0] === "event" && c[1] === "cta_click").map((c) => (c[2] as { destination: string }).destination);
  assert.deepEqual(clicks, ["/fr/contact/?sujet=swiss-gpt"], "GA: nothing after « Refuser », not even a cookieless ping");
  assert.deepEqual(
    phCaptured.map(([e, p]) => [e, (p as { destination: string }).destination]),
    posthogConfigured ? [["cta_click", "/fr/contact/?sujet=swiss-gpt"], ["cta_click", "/fr/contact/"]] : [],
  );
});

test("withdrawal during the POST: nothing to GA/GTM, PostHog without intent or campaign", async () => {
  browser(CAMPAIGN, { aiSource: "chatgpt" });
  fakePostHog();
  recordAttributionPage("/fr/contact/", hasEffectiveConsent());
  let respond!: () => void;
  const sent: string[] = [];
  const submit = createContactSubmitter({
    fetchImpl: ((url: string, init: RequestInit) => {
      sent.push(String(init.body));
      return new Promise<Response>((resolve) => (respond = () => resolve(new Response("{}", { status: 200 }))));
    }) as unknown as typeof fetch,
    track: trackEvent,
    readContext: readSubmissionContext,
    formLocation: () => "/fr/contact/",
  });
  const typed = { name: "Ada", email: "ada@example.ch", message: "Bonjour", consent: true, context: "Swiss GPT", intent: "swiss-gpt", foundVia: "google" };
  const pending = submit(typed);
  // Consent held when the payload was serialised: the message itself goes out.
  assert.equal(JSON.parse(sent[0]).landingPage, "/fr/");
  saveConsentChoice("minimal");
  consentChanged();
  respond();
  assert.equal(await pending, "success", "Formspark delivery is unaffected");
  const banned = ["intent", "ai_source", "lead_utm_source", "lead_utm_campaign", "found_via"];
  assertNothingToGoogle("generate_lead");
  const ph = phCaptured.filter(([e]) => e === "generate_lead");
  assert.equal(ph.length, posthogConfigured ? 1 : 0);
  for (const [, props] of ph) for (const key of banned) assert.equal(key in (props as object), false, `PostHog: ${key}`);
});

test("the gate strips every attribution parameter and URL query under refusal only", () => {
  const params = { cta: "x", destination: "https://houle.ai/fr/contact/?sujet=a#b", intent: "a", ai_source: "chatgpt", lead_utm_source: "g", found_via: "google", gclid: "c", value: 1 };
  assert.deepEqual(gateMeasurement(params, true), { params });
  assert.deepEqual(gateMeasurement(params, false), {
    params: { cta: "x", destination: "https://houle.ai/fr/contact/", value: 1 },
  });
});

test("every measurement event goes through trackEvent (the gate)", () => {
  const files = ["src/components", "app"].flatMap(function walk(dir: string): string[] {
    return fs.readdirSync(path.join(process.cwd(), dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [`${dir}/${e.name}`] : [],
    );
  });
  for (const file of files) {
    const src = fs.readFileSync(path.join(process.cwd(), file), "utf8");
    assert.doesNotMatch(src, /gtag\(\s*["']event["']|posthog\.capture\(|gtmDataLayer\.push\(|dataLayer\.push\(/, `${file}: dispatch outside trackEvent`);
  }
});

test("refusal before the Google scripts load: the queued config is rewritten (path only, no referrer)", () => {
  const win = browser(CAMPAIGN, { aiSource: "chatgpt" });
  const queued = (function (..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    return arguments;
  })("config", "G-TEST1234", { page_location: CAMPAIGN, page_referrer: "https://chatgpt.com/" });
  win.dataLayer = [queued];
  gtmPushes.push({ ai_source: "chatgpt" });
  recordAttributionPage("/fr/", hasEffectiveConsent());
  saveConsentChoice("minimal");
  consentChanged();
  assert.deepEqual(Array.from(queued as ArrayLike<unknown>), ["config", "G-TEST1234", { page_location: "https://houle.ai/fr/", page_referrer: "" }]);
  assert.equal(gtmPushes.some((e) => "ai_source" in e && e.ai_source), false);
});

test("the sanitizer is generic: every click id, every referrer field, every URL query, keys included", () => {
  for (const key of ["gclid", "fbclid", "msclkid", "ttclid", "sccid", "rdt_cid", "li_fat_id", "twclid", "dclid", "wbraid", "gbraid", "yclid", "irclickid", "click_id", "$initial_gclid", "$session_entry_rdt_cid", "page_referrer", "$referrer", "$referring_domain", "document_referrer", "utm_id", "lead_utm_source", "gad_source", "mc_cid", "intent", "ai_source", "found_via"]) {
    assert.equal(isAttributionKey(key), true, key);
  }
  for (const key of ["cta", "destination", "lead_name", "form_location", "$current_url", "$pathname", "faq_question", "percent_scrolled", "$device_id", "distinct_id"]) {
    assert.equal(isAttributionKey(key), false, key);
  }
  const payload = {
    event: "$pageview",
    properties: {
      $current_url: "https://houle.ai/fr/?sccid=1&rdt_cid=2#x",
      sccid: "1",
      rdt_cid: "2",
      yclid: "3",
      "https://houle.ai/fr/?fbclid=k": 1,
      nested: { list: ["https://chatgpt.com/c/1?q=x", "/fr/contact/?sujet=swiss-gpt", "plain text?"], irclickid: "z" },
    },
  };
  assert.deepEqual(stripAttributionProps(payload), {
    event: "$pageview",
    properties: {
      $current_url: "https://houle.ai/fr/",
      "https://houle.ai/fr/": 1,
      nested: { list: ["https://chatgpt.com/c/1", "/fr/contact/", "plain text?"] },
    },
  });
});

test("refusal before the Google scripts load: queued GTM lead objects and gtag events lose click ids, referrers and URL queries", () => {
  const win = browser(CAMPAIGN);
  const event = (function (..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    return arguments;
  })("event", "generate_lead", { lead_name: "f", page_referrer: "https://chatgpt.com/", page_location: "https://houle.ai/fr/contact/?sujet=ai-agents&fbclid=f" });
  win.dataLayer = [event];
  gtmPushes.push({ event: "generate_lead", fbclid: "f", sccid: "s", destination: "/fr/contact/?sujet=swiss-gpt", page_url: "https://houle.ai/fr/?rdt_cid=r" });
  saveConsentChoice("minimal");
  consentChanged();
  assert.deepEqual(Array.from(event as ArrayLike<unknown>), ["event", "generate_lead", { lead_name: "f", page_location: "https://houle.ai/fr/contact/" }]);
  assert.deepEqual(gtmPushes.find((e) => e.event === "generate_lead"), { event: "generate_lead", destination: "/fr/contact/", page_url: "https://houle.ai/fr/" });
  // PostHog's before_send uses the same function.
  assert.deepEqual(beforeSend({ event: "x", properties: { sccid: "1", $referrer: "r", u: "https://houle.ai/?a=1" } }), { event: "x", properties: { u: "https://houle.ai/" } });
});

test("« Refuser » then « Accepter » in the same document: Google measurement resumes", () => {
  browser(CAMPAIGN);
  saveConsentChoice("minimal");
  trackEvent("cta_click", { cta: "hero", destination: "/fr/contact/" });
  assertNothingToGoogle("cta_click");
  saveConsentChoice("accepted");
  trackEvent("cta_click", { cta: "hero", destination: "/fr/contact/" });
  assert.equal(gtagCalls.filter((c) => c[0] === "event" && c[1] === "cta_click").length, 1);
});
