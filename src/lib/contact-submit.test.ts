/**
 * Guard (A5): after « Refuser », the contact submission carries no automatic
 * attribution, whatever happened before (refusal, acceptance then refusal,
 * reload, refusal in another tab). The payload is intercepted exactly as the
 * form serialises it. The approved default (granted until « Refuser »,
 * DECISIONS.md 23.11.2026) still sends it.
 */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import {
  ATTRIBUTION_STORAGE_KEY,
  recordAttributionPage,
  resetAttributionForTests,
  syncAttributionStorage,
} from "./attribution.ts";
import { hasEffectiveConsent } from "./consent-mode.ts";
import fs from "node:fs";
import path from "node:path";
import {
  AUTOMATIC_FIELDS,
  CONTACT_MESSAGE_MAX,
  FORMSPARK_ACTION_URL,
  buildContactPayload,
  createContactSubmitter,
  readSubmissionContext,
} from "./contact-submit.ts";
import { createContactSchema } from "./contact-validation.ts";

type Store = Map<string, string>;
const storage = (store: Store) => ({
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
});

let session: Store;
let local: Store;
let cookie = "";

function browser(href: string, referrer = "") {
  const url = new URL(href);
  const g = globalThis as Record<string, unknown>;
  g.window = {
    location: { href, pathname: url.pathname, origin: url.origin, search: url.search, hostname: url.hostname },
    sessionStorage: storage(session),
    localStorage: storage(local),
  };
  g.document = {
    referrer,
    get cookie() {
      return cookie;
    },
  };
  Object.defineProperty(globalThis, "navigator", { value: { cookieEnabled: true }, configurable: true, writable: true });
}

function refuse() {
  cookie = "cookieConsent=minimal; _ga=GA1.1.123.456";
  local.set("cookieConsent", "minimal");
}
function accept() {
  cookie = "cookieConsent=accepted; _ga=GA1.1.123.456";
  local.set("cookieConsent", "accepted");
}

const typed = {
  name: " Ada ",
  email: "ada@example.ch",
  company: "",
  phone: "",
  message: "Bonjour",
  consent: true,
};

/** What the form sends (same calls as contact-form.tsx). */
function intercept() {
  return buildContactPayload(typed, readSubmissionContext());
}

function automatic(payload: Record<string, unknown>) {
  return AUTOMATIC_FIELDS.filter((key) => key in payload);
}

const CAMPAIGN = "https://houle.ai/fr/?utm_source=google&utm_campaign=brand&gclid=abc";

beforeEach(() => {
  session = new Map();
  local = new Map();
  cookie = "_ga=GA1.1.123.456";
  resetAttributionForTests();
});

test("default (no choice yet): attribution is sent, as decided on 23.11.2026", () => {
  browser(CAMPAIGN, "https://www.google.com/search?q=x");
  recordAttributionPage("/fr/", hasEffectiveConsent());
  recordAttributionPage("/fr/contact/", hasEffectiveConsent());
  const payload = intercept();
  assert.equal(payload.landingPage, "/fr/");
  assert.equal(payload.gclid, "abc");
  assert.equal(payload.firstReferrer, "https://www.google.com");
  assert.equal(payload.pagesViewed, "/fr/ > /fr/contact/");
  assert.equal(payload.gaClientId, "123.456");
  assert.equal(payload.name, "Ada");
});

test("refused from the start: nothing automatic is recorded or sent", () => {
  refuse();
  browser(CAMPAIGN, "https://www.google.com/");
  recordAttributionPage("/fr/", hasEffectiveConsent());
  recordAttributionPage("/fr/contact/", hasEffectiveConsent());
  assert.equal(session.has(ATTRIBUTION_STORAGE_KEY), false);
  const payload = intercept();
  assert.deepEqual(automatic(payload), []);
  assert.deepEqual(Object.keys(payload).sort(), ["company", "consent", "email", "message", "name", "phone"]);
});

test("accepted, then refused: memory and storage are wiped and nothing is sent", () => {
  accept();
  browser(CAMPAIGN, "https://www.google.com/");
  recordAttributionPage("/fr/", hasEffectiveConsent());
  assert.equal(session.has(ATTRIBUTION_STORAGE_KEY), true);
  refuse();
  syncAttributionStorage(hasEffectiveConsent()); // cookie-consent-changed
  assert.equal(session.has(ATTRIBUTION_STORAGE_KEY), false);
  recordAttributionPage("/fr/contact/", hasEffectiveConsent());
  assert.deepEqual(automatic(intercept()), []);
});

test("refused in another tab without any event here: the submission re-checks consent", () => {
  browser(CAMPAIGN, "https://www.google.com/");
  recordAttributionPage("/fr/", hasEffectiveConsent());
  refuse(); // shared cookie changed elsewhere, no listener ran in this tab
  assert.deepEqual(automatic(intercept()), []);
});

test("reload after a refusal: a leftover session copy is neither restored nor sent", () => {
  accept();
  browser(CAMPAIGN);
  recordAttributionPage("/fr/", hasEffectiveConsent());
  const leftover = session.get(ATTRIBUTION_STORAGE_KEY);
  assert.ok(leftover);
  refuse();
  resetAttributionForTests(); // reload: module memory is gone
  session.set(ATTRIBUTION_STORAGE_KEY, leftover!); // stale copy, e.g. storage written by an old version
  browser("https://houle.ai/fr/contact/?utm_source=x&gclid=y", "https://www.google.com/");
  recordAttributionPage("/fr/contact/", hasEffectiveConsent());
  assert.equal(session.has(ATTRIBUTION_STORAGE_KEY), false);
  assert.deepEqual(automatic(intercept()), []);
});

test("accepted again after a refusal: attribution starts over from the current page", () => {
  refuse();
  browser("https://houle.ai/fr/services/");
  recordAttributionPage("/fr/services/", hasEffectiveConsent());
  accept();
  syncAttributionStorage(hasEffectiveConsent());
  recordAttributionPage("/fr/services/", hasEffectiveConsent());
  const payload = intercept();
  assert.equal(payload.landingPage, "/fr/services/");
  assert.equal(payload.gaClientId, "123.456");
});

// ---------------------------------------------------------------------------
// A6: dependable submission. Formspark is always mocked; any real network
// call fails the test.
// ---------------------------------------------------------------------------

const ERRORS = { required: "req", invalidEmail: "mail", maxLength: "max", consent: "consent" };
const schema = createContactSchema(ERRORS);
const valid = { ...typed, consent: true };

test("required fields reject spaces only; the limit counts the trimmed message", () => {
  assert.equal(schema.safeParse({ ...valid, name: "   " }).success, false);
  assert.equal(schema.safeParse({ ...valid, message: " \n\t " }).success, false);
  assert.equal(schema.safeParse({ ...valid, email: "  " }).success, false);
  assert.equal(schema.safeParse({ ...valid, consent: false }).success, false);
  assert.equal(schema.safeParse({ ...valid, message: "a".repeat(CONTACT_MESSAGE_MAX - 1) }).success, true);
  assert.equal(schema.safeParse({ ...valid, message: "a".repeat(CONTACT_MESSAGE_MAX) }).success, true);
  const over = schema.safeParse({ ...valid, message: "a".repeat(CONTACT_MESSAGE_MAX + 1) });
  assert.equal(over.success, false);
  assert.equal(over.success ? "" : over.error.issues[0].message, "max");
  const padded = schema.safeParse({ ...valid, name: "  Ada ", message: `  ${"a".repeat(CONTACT_MESSAGE_MAX)}  ` });
  assert.equal(padded.success, true);
  assert.equal(padded.success && padded.data.name, "Ada");
  // Optional fields really are optional.
  assert.equal(schema.safeParse({ name: "A", email: "a@b.ch", message: "m", consent: true }).success, true);
});

test("a detail typed for another « found via » choice is never sent", () => {
  const ctx = { consented: false, attribution: null, pageUrl: "" };
  const google = buildContactPayload({ ...valid, foundVia: "google", foundViaDetail: "old AI prompt" }, ctx);
  assert.equal(google.foundVia, "Google");
  assert.equal("foundViaDetail" in google, false);
  const ai = buildContactPayload({ ...valid, foundVia: "ai_assistant", foundViaDetail: "  ChatGPT  " }, ctx);
  assert.equal(ai.foundViaDetail, "ChatGPT");
});

type Call = { url: string; body: Record<string, unknown> };
function harness(respond: (signal: AbortSignal) => Promise<Response>, timeoutMs = 50) {
  const calls: Call[] = [];
  const events: string[] = [];
  const submit = createContactSubmitter({
    fetchImpl: (async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return respond(init.signal as AbortSignal);
    }) as typeof fetch,
    track: (name) => void events.push(name),
    readContext: () => ({ consented: true, attribution: null, pageUrl: "https://houle.ai/fr/contact/" }),
    formLocation: () => "/fr/contact/",
    timeoutMs,
  });
  return { calls, events, submit };
}
const leads = (events: string[]) => events.filter((e) => e === "generate_lead").length;

// Any accidental real request fails loudly.
globalThis.fetch = (() => {
  throw new Error("real network call in a test");
}) as typeof fetch;

test("confirmed success: one request to the mocked receiver, exactly one generate_lead", async () => {
  const h = harness(async () => new Response("{}", { status: 200 }));
  assert.equal(await h.submit(valid), "success");
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].url, FORMSPARK_ACTION_URL);
  assert.equal(h.calls[0].body.message, "Bonjour");
  assert.equal(leads(h.events), 1);
});

test("double click: the second submit is refused while the first is in flight", async () => {
  let release!: () => void;
  const h = harness(() => new Promise((resolve) => (release = () => resolve(new Response("{}", { status: 200 })))));
  const first = h.submit(valid);
  const second = await h.submit(valid);
  assert.equal(second, "busy");
  release();
  assert.equal(await first, "success");
  assert.equal(h.calls.length, 1);
  assert.equal(leads(h.events), 1);
});

test("rejection, network failure and timeout: error, no lead, a new attempt is possible", async () => {
  const rejected = harness(async () => new Response("bad", { status: 422 }));
  assert.equal(await rejected.submit(valid), "error");
  assert.equal(leads(rejected.events), 0);
  assert.deepEqual(rejected.events, ["form_submit_error"]);

  const offline = harness(async () => {
    throw new TypeError("Failed to fetch");
  });
  assert.equal(await offline.submit(valid), "error");
  assert.equal(leads(offline.events), 0);

  const hanging = harness(
    (signal) =>
      new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")))),
    20,
  );
  assert.equal(await hanging.submit(valid), "error");
  assert.equal(leads(hanging.events), 0);
  // Not stuck in flight after a failure.
  assert.notEqual(await hanging.submit(valid), "busy");
});

test("the form uses the guarded submitter, one result region and waits for hydration", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "src/components/ui/contact-form.tsx"), "utf8");
  assert.match(src, /createContactSubmitter\(/);
  assert.match(src, /readContext: readSubmissionContext/);
  assert.match(src, /disabled=\{!hydrated \|\| sending\}/);
  assert.doesNotMatch(src, /\bfetch\(\s*FORMSPARK|api\.formspark\.io|submit-form\.com/);
  assert.doesNotMatch(src, /from "sonner"|toast\./, "second notification region");
  assert.doesNotMatch(src, /form\.reset\([^)]*\);\s*\n\s*setStatus\("error"\)/);
});

test("a validation load failure blocks submission on a registered field", () => {
  const form = fs.readFileSync(path.join(process.cwd(), "src/components/ui/contact-form.tsx"), "utf8");
  // React Hook Form deletes root errors before checking whether to submit.
  const field = form.match(/errors:\s*\{\s*(\w+):\s*\{\s*type:\s*"load"/)?.[1];
  assert.ok(field && field !== "root" && form.includes('name="' + field + '"'));
});

test("the subject's language comes from the contact page's locale, not from <html lang>", () => {
  const form = fs.readFileSync(path.join(process.cwd(), "src/components/ui/contact-form.tsx"), "utf8");
  assert.doesNotMatch(form, /documentElement\.lang/, "the root layout's lang can lag after client navigation");
  assert.match(form, /intentContext\(locale, window\.location\.search\)/);
  const page = fs.readFileSync(path.join(process.cwd(), "app/[locale]/contact/page.tsx"), "utf8");
  assert.match(page, /<ContactForm\s+locale=\{locale\}/);
});

test("an HTML fallback, invalid receipt or redirect cannot confirm a lead", async () => {
  for (const body of ["<html>ok</html>", "{", "null", "[]", "false"]) {
    const h = harness(async () => new Response(body));
    assert.equal(await h.submit(valid), "error");
    assert.equal(leads(h.events), 0);
  }
  const h = harness(async () => Object.defineProperty(new Response("{}"), "redirected", { value: true }));
  assert.equal(await h.submit(valid), "error");
  assert.equal(leads(h.events), 0);
});

test("broken analytics cannot reverse a confirmed submission or block a retry", async () => {
  const submit = createContactSubmitter({
    fetchImpl: async (_, init) => {
      assert.equal(init?.redirect, "error");
      return new Response("{}");
    },
    track: () => { throw new Error("offline"); },
    readContext: () => ({ consented: false, attribution: null, pageUrl: "" }),
    formLocation: () => "/fr/contact/",
  });
  assert.equal(await submit(valid), "success");
  assert.equal(await submit(valid), "success");
});
