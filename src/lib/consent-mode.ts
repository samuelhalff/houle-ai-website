/**
 * Google Consent Mode v2 helpers shared by the root layout bootstrap, the
 * cookie banner and the analytics helpers. Dependency-free so it can be unit
 * tested with `node --test`.
 *
 * Legal line (Sam, 23.11.2026, decided knowing the GDPR/Planet49 risk for
 * EU/EEA/UK visitors, see DECISIONS.md and the privacy/cookie policy):
 * everywhere, a visitor who ignores the banner is treated like one who
 * clicked "Accepter": all four Consent Mode signals granted by default,
 * PostHog persistent with replay, OpenAI pixel loaded. Only "Refuser" stops
 * it. A stored choice always overrides the default.
 *
 * The defaults are a list of rules (CONSENT_DEFAULT_RULES, most specific
 * region first, last rule without region = rest of world) so a regional
 * split can be restored by adding a rule, e.g.
 * { region: EEA_UK_REGIONS, granted: false, waitForUpdate: 500 }. Client-side
 * tools follow defaultGrantedClientSide(), which must then be revisited too
 * (the browser does not know Google's IP region).
 */

import { stripAttributionProps } from "./measurement-gate";

export const CONSENT_KEY = "cookieConsent";

/** Values written by current and older banner versions. */
export type StoredConsent = "accepted" | "minimal" | "declined";
/** Normalised choice: accepted = all granted, refused = all denied. */
export type ConsentChoice = "accepted" | "refused";

export type ConsentModeState = {
  ad_storage: "granted" | "denied";
  analytics_storage: "granted" | "denied";
  ad_user_data: "granted" | "denied";
  ad_personalization: "granted" | "denied";
};

/** EEA member states (EU 27 + IS, LI, NO) and the United Kingdom. */
export const EEA_UK_REGIONS = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IS", "IE", "IT", "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL",
  "PT", "RO", "SK", "SI", "ES", "SE", "GB",
] as const;

export type ConsentDefaultRule = {
  /** ISO 3166 codes; omitted = every other region. */
  region?: readonly string[];
  granted: boolean;
  /** ms the tags wait for the banner's update (opt-in regions). */
  waitForUpdate?: number;
};

/** Single rule since 23.11.2026: granted everywhere until "Refuser". */
export const CONSENT_DEFAULT_RULES: readonly ConsentDefaultRule[] = [{ granted: true }];

/** Default for our own client-side tools (PostHog, OpenAI pixel, attribution session copy). */
export function defaultGrantedClientSide(): boolean {
  return CONSENT_DEFAULT_RULES.every((rule) => rule.granted);
}

/** Stored choice wins; otherwise the default (granted). */
export function effectiveConsent(choice: ConsentChoice | null, defaultGranted = defaultGrantedClientSide()): boolean {
  if (choice === "accepted") return true;
  if (choice === "refused") return false;
  return defaultGranted;
}

/** Browser: may our own tools store identifiers and measure fully right now? */
export function hasEffectiveConsent(): boolean {
  if (typeof window === "undefined") return false;
  return effectiveConsent(readConsentChoice());
}

/** Known AI assistants (referrer host or utm_source value) → ai_source label. */
export const AI_SOURCES: ReadonlyArray<[string, string]> = [
  ["chatgpt.com", "chatgpt"],
  ["chat.openai.com", "chatgpt"],
  ["perplexity.ai", "perplexity"],
  ["claude.ai", "claude"],
  ["copilot.microsoft.com", "copilot"],
  ["copilot.cloud.microsoft", "copilot"],
  ["gemini.google.com", "gemini"],
  ["bard.google.com", "gemini"],
  ["chat.deepseek.com", "deepseek"],
  ["chat.mistral.ai", "mistral"],
  ["meta.ai", "meta_ai"],
  ["grok.com", "grok"],
  ["you.com", "you"],
  ["phind.com", "phind"],
  ["kagi.com", "kagi"],
];

function matchAiHost(host: string): string | null {
  const h = host.toLowerCase().replace(/^www\./, "");
  if (!h) return null;
  for (const [domain, label] of AI_SOURCES) {
    if (h === domain || h.endsWith(`.${domain}`)) return label;
  }
  return null;
}

/**
 * ai_source from the referrer (host only) or utm_source (ChatGPT adds
 * utm_source=chatgpt.com). Returns a fixed label, never the raw value.
 */
export function detectAiSource(referrer: string | null | undefined, utmSource: string | null | undefined): string | null {
  if (referrer) {
    try {
      const fromRef = matchAiHost(new URL(referrer).hostname);
      if (fromRef) return fromRef;
    } catch {}
  }
  const utm = (utmSource || "").trim().toLowerCase();
  if (!utm) return null;
  const byHost = matchAiHost(utm);
  if (byHost) return byHost;
  const labels = new Set(AI_SOURCES.map(([, label]) => label));
  return labels.has(utm) ? utm : null;
}

export const AI_SOURCE_KEY = "ai_source";

export function consentStateFor(granted: boolean): ConsentModeState {
  const value = granted ? "granted" : "denied";
  return {
    ad_storage: value,
    analytics_storage: value,
    ad_user_data: value,
    ad_personalization: value,
  };
}

/** Maps any stored value (old or new) to a concrete choice, or null. */
export function normaliseStoredConsent(value: unknown): ConsentChoice | null {
  if (value === "accepted") return "accepted";
  if (value === "minimal" || value === "declined") return "refused";
  return null;
}

function isStoredConsent(value: unknown): value is StoredConsent {
  return value === "accepted" || value === "minimal" || value === "declined";
}

/**
 * Picks the stored choice from the cookie and the localStorage mirror.
 * The cookie carries the 12-month expiry stated in the cookies policy, so it
 * wins; the localStorage entry only counts where the browser cannot store
 * cookies at all. An expired cookie therefore means "undecided" again, and an
 * invalid localStorage value never hides a valid cookie (e.g. a refusal).
 */
export function pickStoredConsent(
  localValue: string | null,
  cookieValue: string | null,
  cookiesEnabled: boolean
): StoredConsent | null {
  if (isStoredConsent(cookieValue)) return cookieValue;
  if (!cookiesEnabled && isStoredConsent(localValue)) return localValue;
  return null;
}

/** Raw stored value (see pickStoredConsent). */
export function readStoredConsentValue(): StoredConsent | null {
  if (typeof window === "undefined") return null;
  let localValue: string | null = null;
  let cookieValue: string | null = null;
  let cookiesEnabled = true;
  try {
    localValue = window.localStorage.getItem(CONSENT_KEY);
  } catch {
    localValue = null;
  }
  try {
    const match = document.cookie.match(
      new RegExp(`(?:^|; )${CONSENT_KEY}=([^;]*)`),
    );
    cookieValue = match ? match[1] : null;
  } catch {
    cookieValue = null;
  }
  try {
    cookiesEnabled = navigator.cookieEnabled !== false;
  } catch {
    cookiesEnabled = true;
  }
  return pickStoredConsent(localValue, cookieValue, cookiesEnabled);
}

/**
 * Choice made in this document, kept in memory (window.__consentChoice) so it
 * holds even where the browser can store neither cookies nor localStorage:
 * a « Refuser » that cannot be persisted must still stop measurement until
 * the page is closed.
 */
type ConsentMemory = { __consentChoice?: ConsentChoice };

export function rememberConsentChoice(choice: ConsentChoice | null) {
  if (typeof window === "undefined") return;
  try {
    const w = window as unknown as ConsentMemory;
    if (choice) w.__consentChoice = choice;
    else delete w.__consentChoice;
  } catch {}
}

function rememberedConsentChoice(): ConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const value = (window as unknown as ConsentMemory).__consentChoice;
    return value === "accepted" || value === "refused" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Current choice: a refusal made in this document always wins; otherwise the
 * stored choice (which also reflects another tab), otherwise the choice made
 * in this document, otherwise none (the default applies).
 */
export function readConsentChoice(): ConsentChoice | null {
  const remembered = rememberedConsentChoice();
  if (remembered === "refused") return "refused";
  return normaliseStoredConsent(readStoredConsentValue()) ?? remembered;
}

/**
 * Records the visitor's choice: in memory first (always works), then the
 * cookie (12 months, cookies policy) and the localStorage mirror.
 */
export function saveConsentChoice(value: StoredConsent) {
  rememberConsentChoice(normaliseStoredConsent(value));
  if (typeof window === "undefined") return;
  const maxAge = 60 * 60 * 24 * 365;
  try {
    document.cookie = `${CONSENT_KEY}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
  } catch {}
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // localStorage blocked (private browsing): cookie and memory remain.
  }
}

/**
 * « Refuser » before gtag.js/gtm.js have loaded: the commands still waiting in
 * a layer must not carry the landing campaign. Rewrites them in place: the
 * config gets the page path only (no query, no fragment) and an empty
 * referrer; config, set and event parameters lose every attribution
 * parameter (measurement-gate); plain layer objects lose those keys too.
 * Already-processed entries are rewritten harmlessly.
 */
export function scrubQueuedMeasurement(layer: unknown[] | undefined, page: string) {
  if (!Array.isArray(layer)) return;
  for (let i = 0; i < layer.length; i++) {
    const entry = layer[i] as Record<string | number, unknown> | null;
    if (!entry || typeof entry !== "object") continue;
    const isCommand = typeof (entry as { length?: unknown }).length === "number" && typeof entry[0] === "string";
    if (isCommand) {
      const command = entry[0];
      const last = Number((entry as { length: number }).length) - 1;
      const params = entry[last];
      if (last < 1 || !params || typeof params !== "object" || Array.isArray(params)) continue;
      if (command === "config") {
        entry[last] = { ...stripAttributionProps(params as Record<string, unknown>), page_location: page, page_referrer: "" };
      } else if (command === "set" || command === "event") {
        entry[last] = stripAttributionProps(params as Record<string, unknown>);
      }
    } else if (!Array.isArray(entry)) {
      // Plain layer object (GTM lead events, ai_source…): same sanitizer, in place.
      const clean = stripAttributionProps(entry as Record<string, unknown>);
      for (const key of Object.keys(entry)) delete entry[key];
      Object.assign(entry, clean);
    }
  }
}

/**
 * « Refuser »: no AI referral, and (defence in depth, Google receives nothing
 * after a refusal) queued and live page context without campaign data.
 */
export function forgetCampaignContext() {
  forgetAiSource();
  if (typeof window === "undefined") return;
  try {
    const w = window as unknown as { dataLayer?: unknown[]; gtmDataLayer?: unknown[] };
    const page = `${window.location.origin}${window.location.pathname}`;
    scrubQueuedMeasurement(w.dataLayer, page);
    scrubQueuedMeasurement(w.gtmDataLayer, page);
  } catch {}
  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag === "function") {
      gtag("set", { page_location: `${window.location.origin}${window.location.pathname}`, page_referrer: "" });
    }
  } catch {}
}

/**
 * « Refuser »: forgets the AI-assistant referral (window.__aiSource, the
 * ai_source session entry and the GA/GTM parameters set by the bootstrap).
 */
export function forgetAiSource() {
  if (typeof window === "undefined") return;
  const w = window as unknown as {
    __aiSource?: string;
    gtag?: (...args: unknown[]) => void;
    gtmDataLayer?: unknown[];
  };
  let had = false;
  try {
    had = Boolean(w.__aiSource);
    delete w.__aiSource;
  } catch {}
  try {
    window.sessionStorage.removeItem(AI_SOURCE_KEY);
  } catch {}
  if (!had) return;
  try {
    if (typeof w.gtag === "function") {
      w.gtag("set", "user_properties", { ai_source: null });
      w.gtag("set", { ai_source: null });
    }
    if (Array.isArray(w.gtmDataLayer)) w.gtmDataLayer.push({ ai_source: undefined });
  } catch {}
}

/**
 * « Refuser » stops Google measurement entirely (default chosen 25.12.2026,
 * DECISIONS.md): no cookieless pings. The flag keeps gtag.js/gtm.js from
 * loading when they have not loaded yet; GA's own opt-out property
 * (window["ga-disable-<id>"]) silences a library that is already running.
 * Accepting again clears both and loads the libraries if they were held back.
 */
const GOOGLE_HIT = /google-analytics\.com|googletagmanager\.com|analytics\.google\.com|doubleclick\.net|\/g\/collect/;

/**
 * gtag.js batches events (web_vitals, scroll…) and flushes them about a
 * second later; ga-disable does not drop a batch already formed, so a hit
 * captured before « Refuser » left after it (seen live, 25.12.2026). While
 * refused, Google hits sent with sendBeacon or fetch are dropped here.
 */
export function installGoogleHitGuard() {
  if (typeof window === "undefined") return;
  const w = window as unknown as Record<string, unknown> & Window;
  if (w.__gardeMesure) return;
  w.__gardeMesure = true;
  const refused = () => w.__mesureRefusee === true;
  const urlOf = (input: unknown) =>
    typeof input === "string" ? input : input instanceof URL ? input.href : (input as Request | undefined)?.url ?? "";
  const nav = w.navigator as Navigator | undefined;
  if (nav && typeof nav.sendBeacon === "function") {
    const beacon = nav.sendBeacon.bind(nav);
    nav.sendBeacon = (url: string | URL, data?: BodyInit | null) =>
      refused() && GOOGLE_HIT.test(urlOf(url)) ? true : beacon(url, data);
  }
  if (typeof w.fetch === "function") {
    const original = w.fetch.bind(w);
    w.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
      refused() && GOOGLE_HIT.test(urlOf(input))
        ? Promise.resolve(new Response(null, { status: 204 }))
        : original(input, init)) as typeof fetch;
  }
}

export function setGoogleMeasurementRefused(refused: boolean) {
  try {
    if (typeof window === "undefined") return;
    const w = window as unknown as Record<string, unknown>;
    if (refused) installGoogleHitGuard();
    w.__mesureRefusee = refused;
    if (typeof w.__gaId === "string") w[`ga-disable-${w.__gaId}`] = refused;
    if (!refused && typeof w.__chargerMesure === "function") (w.__chargerMesure as () => void)();
  } catch {
    // Analytics must never surface errors to users.
  }
}

/** Sends a Consent Mode update for all four v2 keys. Never throws. */
export function updateConsentMode(choice: ConsentChoice) {
  setGoogleMeasurementRefused(choice === "refused");
  try {
    if (typeof window === "undefined") return;
    const gtag = (window as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag !== "function") return;
    const state = consentStateFor(choice === "accepted");
    gtag("consent", "update", state);
    // Same update for GTM, which reads its own layer.
    const layer = (window as { gtmDataLayer?: unknown[] }).gtmDataLayer;
    if (Array.isArray(layer)) {
      (function (..._args: unknown[]) {
        layer.push(arguments);
      })("consent", "update", state);
    }
  } catch {
    // Analytics must never surface errors to users.
  }
}

/**
 * GA client id ("<a>.<b>") from a `document.cookie` string ("_ga=GA1.1.<a>.<b>").
 * Used to join a lead sent by the visitor back to GA acquisition data.
 *
 * Returned whenever a valid _ga cookie exists and the stored choice is not a
 * refusal (undecided visitors carry one: the default grants analytics
 * storage). A refusal always wins, even over a leftover cookie from an
 * earlier "accept".
 */
export function gaClientIdFromCookies(
  cookies: string,
  choice: ConsentChoice | null
): string | undefined {
  if (choice === "refused") return undefined;
  const raw = cookies
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith("_ga="))
    ?.slice("_ga=".length);
  if (!raw) return undefined;
  const parts = raw.split(".");
  if (parts.length < 4) return undefined;
  const clientId = parts.slice(-2).join(".");
  return /^\d+\.\d+$/.test(clientId) ? clientId : undefined;
}

const MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;

export function isValidMeasurementId(id: string | undefined | null): id is string {
  return typeof id === "string" && MEASUREMENT_ID_PATTERN.test(id);
}

const GTM_ID_PATTERN = /^GTM-[A-Z0-9]{4,12}$/;
export const GTM_DATA_LAYER = "gtmDataLayer";

/**
 * Internal traffic (Sam, tests), same rule as guide-assurance.ch: opening any
 * page with ?interne=1 marks the device (localStorage), ?interne=0 clears it.
 * A marked device loads neither gtag.js/GA4, GTM, PostHog nor the OpenAI
 * pixel, so its visits never count. PostHog is also skipped on local hosts
 * (localhost, 127.0.0.1): dev sessions never reach the project.
 * INTERNAL_FLAG_SNIPPET runs first in the inline bootstrap below, before any
 * library is injected; isInternalTraffic is the client-side check.
 */
export const INTERNAL_KEY = "mesure-interne";

export const INTERNAL_FLAG_SNIPPET =
  "try{var iq=new URLSearchParams(location.search).get('interne');if(iq==='1')window.__mesureInterne=true;var ls=window.localStorage;" +
  `if(iq==='1')ls.setItem('${INTERNAL_KEY}','1');else if(iq==='0')ls.removeItem('${INTERNAL_KEY}');` +
  `else if(ls.getItem('${INTERNAL_KEY}')==='1')window.__mesureInterne=true;}catch(e){}`;

/** ?interne=1 → on, ?interne=0 → off, otherwise the stored flag. */
export function internalFlag(param: string | null, stored: string | null): boolean {
  if (param === "1") return true;
  if (param === "0") return false;
  return stored === "1";
}

export function isLocalHost(hostname: string): boolean {
  const h = (hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  return h === "localhost" || h.endsWith(".localhost") || h === "127.0.0.1" || h === "0.0.0.0" || h === "::1";
}

/** Client check, same logic as the snippet (also applies ?interne= reached by client-side navigation). */
export function isInternalTraffic(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { __mesureInterne?: boolean };
  let param: string | null = null;
  try {
    param = new URLSearchParams(window.location.search).get("interne");
    if (param === "1") window.localStorage.setItem(INTERNAL_KEY, "1");
    else if (param === "0") window.localStorage.removeItem(INTERNAL_KEY);
    const on = internalFlag(param, window.localStorage.getItem(INTERNAL_KEY));
    w.__mesureInterne = on;
    return on;
  } catch {
    // Storage unavailable: the URL parameter still counts for this page.
    if (param === "1") w.__mesureInterne = true;
    return param === "1" || (param !== "0" && Boolean(w.__mesureInterne));
  }
}

/** PostHog stays off for internal devices and on local hosts. */
export function isPostHogBlocked(): boolean {
  if (typeof window === "undefined") return true;
  return isInternalTraffic() || isLocalHost(window.location.hostname);
}

/**
 * Inline script for the root layout. Runs before any gtag 'js'/'config' or
 * event: the defaults (CONSENT_DEFAULT_RULES, most specific region first),
 * then the stored choice as an update, the AI-assistant referrer as
 * ai_source, then gtag.js (GA4) and gtm.js are injected after the load event,
 * in idle time, unless the visitor refused (then neither loads and GA's
 * opt-out property is set: no cookieless pings). Consent Mode governs what
 * the tags do for everyone else.
 *
 * GTM runs on its own layer (GTM_DATA_LAYER); the same consent defaults and
 * the stored choice are pushed there too, before gtm.js.
 */
export function buildConsentBootstrap(measurementId: string, gtmId?: string): string {
  if (!isValidMeasurementId(measurementId)) {
    throw new Error(`Invalid GA4 measurement id: ${measurementId}`);
  }
  const gtm = gtmId && GTM_ID_PATTERN.test(gtmId) ? gtmId : null;
  const denied = consentStateFor(false);
  const granted = consentStateFor(true);
  const id = JSON.stringify(measurementId);
  const key = JSON.stringify(CONSENT_KEY);
  const layer = JSON.stringify(GTM_DATA_LAYER);
  return [
    "(function(){",
    INTERNAL_FLAG_SNIPPET,
    "window.dataLayer=window.dataLayer||[];",
    "function gtag(){window.dataLayer.push(arguments);}",
    "window.gtag=gtag;",
    `var g=window[${layer}]=window[${layer}]||[];`,
    "function gt(){g.push(arguments);}",
    "function both(){gtag.apply(null,arguments);gt.apply(null,arguments);}",
    ...CONSENT_DEFAULT_RULES.map((rule) => {
      const state: Record<string, unknown> = { ...consentStateFor(rule.granted) };
      if (rule.region) state.region = rule.region;
      if (rule.waitForUpdate) state.wait_for_update = rule.waitForUpdate;
      return `both('consent','default',${JSON.stringify(state)});`;
    }),
    "both('set','ads_data_redaction',true);",
    // Same rule as pickStoredConsent: the cookie wins, localStorage only
    // counts where cookies cannot be stored.
    // rd() is read again just before gtag.js/gtm.js load: a refusal made in
    // another tab meanwhile still stops them.
    "function ok(v){return v==='accepted'||v==='minimal'||v==='declined';}",
    "function rd(){var c=null,l=null,ce=true;",
    `try{l=window.localStorage.getItem(${key});}catch(e){}`,
    `try{var m=document.cookie.match(/(?:^|; )${CONSENT_KEY}=([^;]*)/);if(m)c=m[1];}catch(e){}`,
    "try{ce=navigator.cookieEnabled!==false;}catch(e){}",
    "if(!ok(c)){c=(!ce&&ok(l))?l:null;}return c;}",
    "var c=rd();",
    // « Refuser » stored: GA's opt-out property is set and gtag.js/gtm.js
    // never load (no cookieless pings); setGoogleMeasurementRefused keeps
    // both in step with later choices in this document.
    `window.__gaId=${id};`,
    "var rf=c==='minimal'||c==='declined';window.__mesureRefusee=rf;",
    `if(rf){window['ga-disable-'+${id}]=true;}`,
    `if(c==='accepted'){both('consent','update',${JSON.stringify(granted)});}`,
    `else if(c==='minimal'||c==='declined'){both('consent','update',${JSON.stringify(denied)});}`,
    // Client-side consent (same rule as hasEffectiveConsent) decides whether
    // the AI-assistant referral is detected and kept at all.
    `var okc=c==='accepted'||(c===null&&${JSON.stringify(defaultGrantedClientSide())});`,
    // AI assistant referrer (fixed label only) as event param + user property.
    `var A=${JSON.stringify(AI_SOURCES)};`,
    "function mh(h){h=(h||'').toLowerCase().replace(/^www\\./,'');if(!h)return null;for(var i=0;i<A.length;i++){if(h===A[i][0]||h.slice(-A[i][0].length-1)==='.'+A[i][0])return A[i][1];}return null;}",
    // Detected and kept only under effective consent; after a refusal any
    // leftover session entry is removed.
    "var ai=null;",
    `if(okc){try{ai=window.sessionStorage.getItem(${JSON.stringify(AI_SOURCE_KEY)});}catch(e){}`,
    "if(!ai){var rh='';try{rh=new URL(document.referrer).hostname;}catch(e){}ai=mh(rh);",
    "if(!ai){var us='';try{us=(new URLSearchParams(location.search).get('utm_source')||'').toLowerCase();}catch(e){}ai=mh(us);if(!ai){for(var j=0;j<A.length;j++){if(A[j][1]===us){ai=us;break;}}}}",
    `if(ai){try{window.sessionStorage.setItem(${JSON.stringify(AI_SOURCE_KEY)},ai);}catch(e){}}}`,
    `}else{try{window.sessionStorage.removeItem(${JSON.stringify(AI_SOURCE_KEY)});}catch(e){}}`,
    "if(ai){window.__aiSource=ai;gtag('set','user_properties',{ai_source:ai});gtag('set',{ai_source:ai});g.push({ai_source:ai});}",
    "gtag('js',new Date());",
    // After « Refuser » the configuration carries no campaign URL or referrer:
    // page path only (no query string, no fragment), empty referrer.
    `gtag('config',${id},okc?{page_location:location.href,page_referrer:document.referrer}:{page_location:location.origin+location.pathname,page_referrer:''});`,
    // gtag.js and gtm.js wait for the first interaction (or 15 s after load),
    // then idle time (3 s at most): the consent defaults and the js/config calls above are already
    // queued and are read when the libraries arrive. The nonce is read now,
    // document.currentScript is gone once this script has run.
    "var cs=document.currentScript,nn=cs&&cs.nonce;",
    "function add(src){var s=document.createElement('script');s.async=true;s.src=src;if(nn)s.nonce=nn;(document.head||document.documentElement).appendChild(s);}",
    "var done=false;function ld(){var nw=rd();if(nw==='minimal'||nw==='declined'){window.__mesureRefusee=true;window['ga-disable-'+window.__gaId]=true;}",
    "if(done||window.__mesureInterne||window.__mesureRefusee)return;done=true;",
    `add('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(${id}));`,
    ...(gtm
      ? [
          `g.push({'gtm.start':new Date().getTime(),event:'gtm.js'});`,
          `add('https://www.googletagmanager.com/gtm.js?id='+${JSON.stringify(gtm)}+'&l='+${layer});`,
        ]
      : []),
    "}",
    "var gone=false,tm=null,EV=['pointerdown','keydown','touchstart','scroll'];",
    // Acceptance after a refusal in this document: load now if the deferred
    // load already passed while the refusal held the libraries back.
    "window.__chargerMesure=function(){if(gone)ld();};",
    "function idle(){if(gone)return;gone=true;for(var q=0;q<EV.length;q++){window.removeEventListener(EV[q],idle);}if(tm)clearTimeout(tm);if(typeof window.requestIdleCallback==='function'){window.requestIdleCallback(ld,{timeout:3000});}else{setTimeout(ld,1);}}",
    "function arm(){tm=setTimeout(idle,15000);}",
    // Internal device (?interne=1): gtag.js and gtm.js never load.
    "if(!window.__mesureInterne){for(var q=0;q<EV.length;q++){window.addEventListener(EV[q],idle,{passive:true,once:true});}",
    "if(document.readyState==='complete'){arm();}else{window.addEventListener('load',arm,{once:true});}}",
    "})();",
  ].join("");
}
