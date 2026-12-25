import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import vm from "node:vm";

import {
  scrubQueuedMeasurement,
  setGoogleMeasurementRefused,
  CONSENT_DEFAULT_RULES,
  buildConsentBootstrap,
  detectAiSource,
  effectiveConsent,
  pickStoredConsent,
  normaliseStoredConsent,
  gaClientIdFromCookies,
  internalFlag,
  isLocalHost,
} from "./consent-mode.ts";

type Run = { calls: unknown[][]; gtmCalls: unknown[]; scripts: { src: string; nonce?: string }[]; session: Record<string, string>; local: Record<string, string>; win: Record<string, unknown> };

function runBootstrap(opts: {
  stored?: string;
  internal?: string;
  storageThrows?: boolean;
  cookie?: string;
  nonce?: string;
  cookiesEnabled?: boolean;
  /** Document state when the bootstrap runs; "complete" by default. */
  readyState?: string;
  /** Leaves the load listener and idle callbacks pending (see deferral test). */
  hold?: boolean;
  referrer?: string;
  search?: string;
  gtmId?: string;
  session?: Record<string, string>;
}): Run & { fireLoad: () => void; flushIdle: () => void; fireInteraction: () => void; fallbackTimers: (() => void)[]; idleOptions: unknown[] } {
  const loadListeners: (() => void)[] = [];
  const interactionListeners: (() => void)[] = [];
  const timers: (() => void)[] = [];
  const idleQueue: (() => void)[] = [];
  const idleOptions: unknown[] = [];
  const dataLayer: unknown[] = [];
  const scripts: { src: string; nonce?: string }[] = [];
  const head = {
    appendChild: (el: { src: string; nonce?: string }) => scripts.push(el),
  };
  const sandbox = {
    window: {
      addEventListener: (type: string, fn: () => void) => {
        if (type === "load") loadListeners.push(fn);
        else interactionListeners.push(fn);
      },
      removeEventListener: () => {},
      setTimeout: (fn: () => void) => timers.push(fn),
      clearTimeout: () => {},
      requestIdleCallback: (fn: () => void, options: unknown) => {
        idleOptions.push(options);
        idleQueue.push(fn);
      },
    } as Record<string, unknown>,
    document: {
      cookie: opts.cookie || "",
      head,
      documentElement: head,
      readyState: opts.readyState ?? "complete",
      currentScript: opts.nonce ? { nonce: opts.nonce } : null,
      createElement: () => ({ src: "", async: false }),
    },
    navigator: { cookieEnabled: opts.cookiesEnabled !== false },
    setTimeout: (fn: () => void) => timers.push(fn),
    clearTimeout: () => {},
    location: {
      search: opts.search || "",
      origin: "https://houle.ai",
      pathname: "/fr/",
      href: `https://houle.ai/fr/${opts.search || ""}`,
    },
    URL,
    URLSearchParams,
    Date,
    encodeURIComponent,
  };
  (sandbox.document as Record<string, unknown>).referrer = opts.referrer || "";
  const session: Record<string, string> = { ...(opts.session || {}) };
  sandbox.window.sessionStorage = {
    getItem: (k: string) => (k in session ? session[k] : null),
    setItem: (k: string, v: string) => {
      session[k] = String(v);
    },
    removeItem: (k: string) => {
      delete session[k];
    },
  };
  sandbox.window.dataLayer = dataLayer;
  const local: Record<string, string> = opts.internal ? { "mesure-interne": opts.internal } : {};
  const boom = () => {
    throw new Error("storage blocked");
  };
  sandbox.window.localStorage = opts.storageThrows ? { getItem: boom, setItem: boom, removeItem: boom } : {
    getItem: (k: string) => (k in local ? local[k] : opts.stored === undefined ? null : opts.stored),
    setItem: (k: string, v: string) => {
      local[k] = String(v);
    },
    removeItem: (k: string) => {
      delete local[k];
    },
  };
  vm.runInNewContext(buildConsentBootstrap("G-TEST1234", opts.gtmId), sandbox);
  const fireLoad = () => loadListeners.splice(0).forEach((fn) => fn());
  const fireInteraction = () => interactionListeners.splice(0).forEach((fn) => fn());
  const flushIdle = () => idleQueue.splice(0).forEach((fn) => fn());
  if (!opts.hold) {
    fireLoad();
    fireInteraction();
    flushIdle();
  }
  // Normalise objects created inside the vm realm.
  return {
    calls: JSON.parse(
      JSON.stringify(dataLayer.map((entry) => Array.from(entry as ArrayLike<unknown>))),
    ),
    gtmCalls: JSON.parse(
      JSON.stringify(
        ((sandbox.window.gtmDataLayer as unknown[]) || []).map((entry) =>
          entry && typeof entry === "object" && "length" in (entry as object) ? Array.from(entry as ArrayLike<unknown>) : entry,
        ),
      ),
    ),
    scripts,
    session,
    local,
    win: sandbox.window,
    fireLoad,
    flushIdle,
    fireInteraction,
    fallbackTimers: timers,
    idleOptions,
  };
}

test("bootstrap grants all four signals by default, everywhere, before js/config", () => {
  const { calls, scripts } = runBootstrap({});
  const commands = calls.map((c) => `${c[0]}:${c[1]}`);
  assert.equal(CONSENT_DEFAULT_RULES.length, 1);
  assert.deepEqual(commands.slice(0, 1), ["consent:default"]);
  const state = calls[0][2] as Record<string, unknown>;
  assert.equal(state.region, undefined);
  for (const key of ["analytics_storage", "ad_storage", "ad_user_data", "ad_personalization"]) {
    assert.equal(state[key], "granted", key);
  }
  // undecided: no update (ignoring the banner = accepting)
  assert.equal(commands.includes("consent:update"), false);
  const jsIndex = calls.findIndex((c) => c[0] === "js");
  const configIndex = commands.indexOf("config:G-TEST1234");
  assert.ok(jsIndex > 0 && configIndex > jsIndex);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, "https://www.googletagmanager.com/gtag/js?id=G-TEST1234");
});

test("bootstrap always loads gtm.js on its own layer with the same consent defaults", () => {
  const run = runBootstrap({ gtmId: "GTM-ABCD123", readyState: "loading", hold: true });
  assert.equal(run.scripts.length, 0, "nothing before load + idle");
  const firstGtm = run.gtmCalls[0] as unknown[];
  assert.deepEqual(firstGtm.slice(0, 2), ["consent", "default"]);
  assert.equal((firstGtm[2] as Record<string, unknown>).ad_personalization, "granted");
  run.fireLoad();
  run.fireInteraction();
  run.flushIdle();
  assert.deepEqual(
    run.scripts.map((s) => s.src),
    [
      "https://www.googletagmanager.com/gtag/js?id=G-TEST1234",
      "https://www.googletagmanager.com/gtm.js?id=GTM-ABCD123&l=gtmDataLayer",
    ],
  );
  const layer = (run.win.gtmDataLayer as unknown[]).map((e) => JSON.parse(JSON.stringify(e)));
  assert.ok(layer.some((e) => e && e.event === "gtm.js"));
});

test("a stored refusal reaches the GTM layer too", () => {
  const run = runBootstrap({ gtmId: "GTM-ABCD123", cookie: "cookieConsent=minimal" });
  const update = (run.gtmCalls as unknown[][]).find((c) => Array.isArray(c) && c[0] === "consent" && c[1] === "update");
  assert.equal((update?.[2] as Record<string, unknown>).ad_storage, "denied");
});

test("bootstrap ignores an invalid GTM id", () => {
  const run = runBootstrap({ gtmId: "GTM-1');x(//" });
  assert.equal(run.scripts.length, 1);
});

test("effective consent: granted unless refused", () => {
  assert.equal(effectiveConsent(null), true);
  assert.equal(effectiveConsent("accepted"), true);
  assert.equal(effectiveConsent("refused"), false);
  // A future regional opt-in rule only needs a different default.
  assert.equal(effectiveConsent(null, false), false);
  assert.equal(effectiveConsent("accepted", false), true);
});

test("AI assistant referrers map to fixed labels", () => {
  assert.equal(detectAiSource("https://chatgpt.com/", null), "chatgpt");
  assert.equal(detectAiSource("https://www.perplexity.ai/search?q=x", null), "perplexity");
  assert.equal(detectAiSource("https://claude.ai/chat/123", null), "claude");
  assert.equal(detectAiSource("https://copilot.microsoft.com/", null), "copilot");
  assert.equal(detectAiSource("https://gemini.google.com/app", null), "gemini");
  assert.equal(detectAiSource("https://www.google.com/", null), null);
  assert.equal(detectAiSource("https://notclaude.ai/", null), null);
  assert.equal(detectAiSource("", "chatgpt.com"), "chatgpt");
  assert.equal(detectAiSource(null, "Perplexity"), "perplexity");
  assert.equal(detectAiSource(null, "newsletter"), null);
  assert.equal(detectAiSource("not a url", null), null);
});

test("bootstrap sets ai_source as event param and user property before config", () => {
  const run = runBootstrap({ referrer: "https://chatgpt.com/c/abc" });
  const setUser = run.calls.findIndex((c) => c[0] === "set" && c[1] === "user_properties");
  const configIndex = run.calls.findIndex((c) => c[0] === "config");
  assert.ok(setUser >= 0 && setUser < configIndex);
  assert.deepEqual(run.calls[setUser][2], { ai_source: "chatgpt" });
  assert.ok(run.calls.some((c) => c[0] === "set" && JSON.stringify(c[1]) === JSON.stringify({ ai_source: "chatgpt" })));
  assert.equal(run.session.ai_source, "chatgpt");
  assert.equal(run.win.__aiSource, "chatgpt");
  const utm = runBootstrap({ search: "?utm_source=perplexity.ai" });
  assert.equal(utm.win.__aiSource, "perplexity");
  const kept = runBootstrap({ session: { ai_source: "claude" } });
  assert.equal(kept.win.__aiSource, "claude");
  const refused = runBootstrap({ referrer: "https://claude.ai/", cookie: "cookieConsent=minimal" });
  assert.equal(refused.session.ai_source, undefined, "no storage after a refusal");
  assert.equal(refused.win.__aiSource, undefined, "no referral detection after a refusal");
  assert.equal(refused.calls.some((c) => c[0] === "set" && c[1] === "user_properties"), false);
  const leftover = runBootstrap({ referrer: "https://claude.ai/", cookie: "cookieConsent=minimal", session: { ai_source: "chatgpt" } });
  assert.equal(leftover.session.ai_source, undefined, "a leftover session entry is removed after a refusal");
  assert.equal(leftover.win.__aiSource, undefined);
  const none = runBootstrap({ referrer: "https://www.google.com/" });
  assert.equal(none.calls.some((c) => c[0] === "set" && c[1] === "user_properties"), false);
});

test("bootstrap queues consent and config at once but loads gtag.js after the first interaction, in idle time", () => {
  const run = runBootstrap({ readyState: "loading", hold: true, nonce: "abc" });
  const commands = run.calls.map((c) => `${c[0]}:${c[1]}`);
  assert.deepEqual(commands.slice(0, 1), ["consent:default"]);
  assert.ok(commands.includes("config:G-TEST1234"));
  assert.equal(run.scripts.length, 0, "no script before the load event");
  run.fireLoad();
  assert.equal(run.scripts.length, 0, "no script without an interaction");
  run.fireInteraction();
  assert.equal(run.scripts.length, 0, "no script before idle time");
  assert.deepEqual(JSON.parse(JSON.stringify(run.idleOptions)), [{ timeout: 3000 }]);
  run.flushIdle();
  assert.equal(run.scripts.length, 1);
  assert.equal(run.scripts[0].src, "https://www.googletagmanager.com/gtag/js?id=G-TEST1234");
  assert.equal(run.scripts[0].nonce, "abc", "nonce captured before the deferral");
});

test("bootstrap loads gtag.js for a reader without interaction, after a fallback delay", () => {
  const run = runBootstrap({ readyState: "loading", hold: true });
  run.fireLoad();
  assert.equal(run.fallbackTimers.length, 1);
  run.fallbackTimers[0]();
  run.flushIdle();
  assert.equal(run.scripts.length, 1);
});

test("bootstrap applies a stored acceptance as an update without region", () => {
  const { calls } = runBootstrap({ cookie: "cookieConsent=accepted" });
  const update = calls.find((c) => c[0] === "consent" && c[1] === "update");
  assert.ok(update);
  const state = update[2] as Record<string, unknown>;
  assert.equal(state.region, undefined);
  assert.equal(state.analytics_storage, "granted");
  assert.equal(state.ad_storage, "granted");
  assert.equal(state.ad_user_data, "granted");
  assert.equal(state.ad_personalization, "granted");
  const updateIndex = calls.indexOf(update);
  const configIndex = calls.findIndex((c) => c[0] === "config");
  assert.ok(updateIndex < configIndex);
});

for (const legacy of ["minimal", "declined"]) {
  test(`bootstrap treats legacy "${legacy}" as refused (all denied)`, () => {
    const { calls } = runBootstrap({ cookie: `cookieConsent=${legacy}` });
    const update = calls.find((c) => c[0] === "consent" && c[1] === "update");
    assert.ok(update);
    const state = update[2] as Record<string, unknown>;
    for (const key of ["analytics_storage", "ad_storage", "ad_user_data", "ad_personalization"]) {
      assert.equal(state[key], "denied");
    }
  });
}

test("bootstrap reads the consent cookie and forwards the nonce", () => {
  const { calls, scripts } = runBootstrap({
    cookie: "foo=1; cookieConsent=accepted",
    nonce: "abc123",
  });
  const update = calls.find((c) => c[0] === "consent" && c[1] === "update");
  assert.equal((update?.[2] as Record<string, unknown>).analytics_storage, "granted");
  assert.equal(scripts[0].nonce, "abc123");
});

test("bootstrap rejects unsafe measurement ids", () => {
  assert.throws(() => buildConsentBootstrap("G-1');alert(1);//"));
});

test("normaliseStoredConsent maps old and new values", () => {
  assert.equal(normaliseStoredConsent("accepted"), "accepted");
  assert.equal(normaliseStoredConsent("minimal"), "refused");
  assert.equal(normaliseStoredConsent("declined"), "refused");
  assert.equal(normaliseStoredConsent("other"), null);
  assert.equal(normaliseStoredConsent(null), null);
});

test("GA client id is read unless the visitor refused", () => {
  const cookies = "foo=1; _ga=GA1.1.1194917214.1689149133; _ga_ABC=GS1.1.x";
  assert.equal(gaClientIdFromCookies(cookies, "accepted"), "1194917214.1689149133");
  // Undecided: the default grants analytics storage.
  assert.equal(gaClientIdFromCookies(cookies, null), "1194917214.1689149133");
  assert.equal(gaClientIdFromCookies(cookies, "refused"), undefined);
  assert.equal(gaClientIdFromCookies("foo=1", null), undefined);
  assert.equal(gaClientIdFromCookies("_ga=GA1.1.abc.def", null), undefined);
  assert.equal(gaClientIdFromCookies("_ga_ABC=GS1.1.1.2", null), undefined);
});

test("cookie is authoritative; localStorage only counts without cookies", () => {
  // Invalid local value never hides a valid cookie (e.g. a refusal).
  assert.equal(pickStoredConsent("garbage", "minimal", true), "minimal");
  assert.equal(pickStoredConsent("accepted", "declined", true), "declined");
  // Cookie expired (12 months) while localStorage remains: undecided again.
  assert.equal(pickStoredConsent("accepted", null, true), null);
  // Cookies blocked: the localStorage entry is the only store.
  assert.equal(pickStoredConsent("declined", null, false), "declined");
  assert.equal(pickStoredConsent("garbage", null, false), null);
});

test("bootstrap follows the same storage rule", () => {
  const refused = runBootstrap({ stored: "garbage", cookie: "cookieConsent=minimal" });
  const update = refused.calls.find((c) => c[0] === "consent" && c[1] === "update");
  assert.equal((update?.[2] as Record<string, unknown>).analytics_storage, "denied");
  const expired = runBootstrap({ stored: "accepted" });
  assert.equal(expired.calls.some((c) => c[0] === "consent" && c[1] === "update"), false);
  const noCookies = runBootstrap({ stored: "accepted", cookiesEnabled: false });
  const local = noCookies.calls.find((c) => c[0] === "consent" && c[1] === "update");
  assert.equal((local?.[2] as Record<string, unknown>).analytics_storage, "granted");
});

test("internal traffic: ?interne=1 marks the device, ?interne=0 clears it, local hosts are detected", () => {
  assert.equal(internalFlag("1", null), true);
  assert.equal(internalFlag(null, "1"), true);
  assert.equal(internalFlag("0", "1"), false);
  assert.equal(internalFlag(null, null), false);
  assert.equal(internalFlag("yes", null), false);
  for (const h of ["localhost", "LOCALHOST:5055", "127.0.0.1", "[::1]", "app.localhost"]) assert.equal(isLocalHost(h.split(/:(?=\d+$)/)[0]), true, h);
  for (const h of ["ark-fid.ch", "houle.ai", "localhost.example.com", ""]) assert.equal(isLocalHost(h), false, h);
});

test("bootstrap: an internal device loads neither gtag.js nor gtm.js", () => {
  const marked = runBootstrap({ search: "?interne=1", gtmId: "GTM-P6QT792D" });
  assert.equal(marked.scripts.length, 0);
  assert.equal(marked.local["mesure-interne"], "1");
  assert.equal(marked.win.__mesureInterne, true);
  const remembered = runBootstrap({ internal: "1", gtmId: "GTM-P6QT792D" });
  assert.equal(remembered.scripts.length, 0);
  const cleared = runBootstrap({ internal: "1", search: "?interne=0", gtmId: "GTM-P6QT792D" });
  assert.equal(cleared.scripts.length, 2);
  assert.equal("mesure-interne" in cleared.local, false);
  assert.equal(runBootstrap({ gtmId: "GTM-P6QT792D" }).scripts.length, 2);
});

test("bootstrap: ?interne=1 counts even without storage, and a flag set before the deferred load wins", () => {
  assert.equal(runBootstrap({ search: "?interne=1", storageThrows: true, gtmId: "GTM-P6QT792D" }).scripts.length, 0);
  const late = runBootstrap({ gtmId: "GTM-P6QT792D", hold: true });
  late.win.__mesureInterne = true;
  late.fireLoad();
  late.fireInteraction();
  late.flushIdle();
  assert.equal(late.scripts.length, 0);
});

test("bootstrap config after « Refuser »: page path only, no campaign query, no referrer", () => {
  const search = "?utm_source=chatgpt.com&utm_campaign=x&gclid=abc";
  const config = (run: { calls: unknown[][] }) => run.calls.find((c) => c[0] === "config")![2] as Record<string, string>;
  const refused = runBootstrap({ search, referrer: "https://chatgpt.com/c/1", cookie: "cookieConsent=minimal" });
  assert.deepEqual(config(refused), { page_location: "https://houle.ai/fr/", page_referrer: "" });
  const granted = runBootstrap({ search, referrer: "https://chatgpt.com/c/1" });
  assert.deepEqual(config(granted), { page_location: `https://houle.ai/fr/${search}`, page_referrer: "https://chatgpt.com/c/1" });
});

test("refusal before gtag.js/gtm.js load: queued commands lose the landing campaign and referrer", () => {
  const search = "?utm_source=chatgpt.com&utm_campaign=x&gclid=abc";
  const run = runBootstrap({ search, referrer: "https://chatgpt.com/c/1", gtmId: "GTM-ABCD123", readyState: "loading", hold: true });
  assert.equal(run.scripts.length, 0, "libraries not loaded yet");
  const live = run.win.dataLayer as ArrayLike<unknown>[];
  const gtm = run.win.gtmDataLayer as unknown[];
  const before = live.map((e) => Array.from(e));
  assert.equal((before.find((c) => c[0] === "config")![2] as Record<string, string>).page_location, `https://houle.ai/fr/${search}`);
  assert.ok(gtm.some((e) => e && typeof e === "object" && "ai_source" in (e as object)));

  scrubQueuedMeasurement(live as unknown[], "https://houle.ai/fr/");
  scrubQueuedMeasurement(gtm, "https://houle.ai/fr/");

  const after = live.map((e) => Array.from(e));
  assert.deepEqual(after.find((c) => c[0] === "config")![2], { page_location: "https://houle.ai/fr/", page_referrer: "" });
  const text = JSON.stringify(after) + JSON.stringify(gtm.filter((e) => !(e && typeof e === "object" && "length" in (e as object))));
  for (const leak of ["utm_", "gclid", "chatgpt", "ai_source", "?"]) assert.equal(text.includes(leak), false, `${leak} still queued in ${text}`);
  // Consent and js commands are untouched.
  assert.deepEqual(after.map((c) => c[0]), before.map((c) => c[0]));
});

// Default of 25.12.2026 (DECISIONS.md): after « Refuser », Google receives no
// hit at all, not even a cookieless ping. Ignoring the banner still counts as
// acceptance (23.11.2026), so an undecided visitor loads both libraries.
for (const legacy of ["minimal", "declined"]) {
  test(`stored refusal ("${legacy}"): neither gtag.js nor gtm.js loads and GA's opt-out is set`, () => {
    const run = runBootstrap({ cookie: `cookieConsent=${legacy}`, gtmId: "GTM-ABCD123" });
    assert.deepEqual(run.scripts, []);
    assert.equal(run.win["ga-disable-G-TEST1234"], true);
    assert.equal(run.win.__mesureRefusee, true);
  });
}

test("undecided or accepted visitor: both libraries load, no opt-out", () => {
  for (const cookie of ["", "cookieConsent=accepted"]) {
    const run = runBootstrap({ cookie, gtmId: "GTM-ABCD123" });
    assert.equal(run.scripts.length, 2, cookie || "undecided");
    assert.notEqual(run.win["ga-disable-G-TEST1234"], true);
  }
});

test("« Refuser » before the deferred load: the libraries never load; « Accepter » later loads them", () => {
  const run = runBootstrap({ gtmId: "GTM-ABCD123", hold: true });
  const g = globalThis as Record<string, unknown>;
  const saved = g.window;
  g.window = run.win;
  try {
    setGoogleMeasurementRefused(true);
    assert.equal(run.win["ga-disable-G-TEST1234"], true);
    run.fireLoad();
    run.fireInteraction();
    run.flushIdle();
    assert.equal(run.scripts.length, 0, "no Google script after « Refuser »");
    setGoogleMeasurementRefused(false);
    assert.equal(run.win["ga-disable-G-TEST1234"], false);
    assert.equal(run.scripts.length, 2, "accepting again loads them");
  } finally {
    g.window = saved;
  }
});

test("a refusal stored by another tab before the deferred load: the libraries never load", () => {
  // Cookies blocked: the choice lives in localStorage, which another tab can change.
  const run = runBootstrap({ gtmId: "GTM-ABCD123", hold: true, cookiesEnabled: false });
  run.local.cookieConsent = "minimal";
  run.fireLoad();
  run.fireInteraction();
  run.flushIdle();
  assert.equal(run.scripts.length, 0, "no Google script once a refusal is stored");
  assert.equal(run.win["ga-disable-G-TEST1234"], true);
});

test("« Refuser » after the libraries loaded: GA's opt-out property silences gtag.js", () => {
  const run = runBootstrap({ gtmId: "GTM-ABCD123" });
  assert.equal(run.scripts.length, 2);
  const g = globalThis as Record<string, unknown>;
  const saved = g.window;
  g.window = run.win;
  try {
    setGoogleMeasurementRefused(true);
    assert.equal(run.win["ga-disable-G-TEST1234"], true);
  } finally {
    g.window = saved;
  }
});

test("« Refuser »: a GA batch formed before the click is not sent afterwards (beacon and fetch)", async () => {
  const sent: string[] = [];
  const win: Record<string, unknown> = {
    navigator: { sendBeacon: (url: string) => (sent.push(`beacon ${url}`), true) },
    fetch: (url: string) => (sent.push(`fetch ${url}`), Promise.resolve(new Response(null))),
  };
  const g = globalThis as Record<string, unknown>;
  const saved = g.window;
  g.window = win;
  try {
    setGoogleMeasurementRefused(true);
    const nav = win.navigator as Navigator;
    const fetchFn = win.fetch as typeof fetch;
    assert.equal(nav.sendBeacon("https://region1.google-analytics.com/g/collect?v=2", "en=web_vitals"), true);
    await fetchFn("https://www.google-analytics.com/g/collect?v=2");
    await fetchFn("https://houle.ai/api/contact");
    assert.deepEqual(sent, ["fetch https://houle.ai/api/contact"]);
    setGoogleMeasurementRefused(false);
    nav.sendBeacon("https://region1.google-analytics.com/g/collect?v=2");
    assert.deepEqual(sent.at(-1), "beacon https://region1.google-analytics.com/g/collect?v=2");
  } finally {
    g.window = saved;
  }
});

test("privacy and cookie policies say Google receives nothing after « Refuser » (5 languages)", () => {
  for (const locale of ["fr", "en", "de", "es", "pt"]) {
    const text = fs.readFileSync(`src/translations/${locale}/legal.json`, "utf8");
    assert.doesNotMatch(text, /\bpings?\b/i, `${locale}: legal text still describes cookieless pings after a refusal`);
    assert.match(text, /Consent Mode/, locale);
    // A refusal cannot unload a Google Tag Manager already running in the page: the policy says so.
    const nextLoad = { fr: /prochain chargement complet/, en: /next full page load/, de: /nächsten vollständigen Laden/, es: /siguiente carga completa/, pt: /próximo carregamento completo/ }[locale]!;
    assert.match(text, nextLoad, `${locale}: limit of a refusal made after Google Tag Manager loaded`);
  }
});
