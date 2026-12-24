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
import {
  AUTOMATIC_FIELDS,
  buildContactPayload,
  readSubmissionContext,
} from "./contact-submit.ts";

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
