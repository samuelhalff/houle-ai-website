"use client";

/**
 * PostHog, loaded late (same policy on ark-fid.ch, houle.ai and
 * guide-assurance.ch, Sam 23.11.2026). houle.ai has its own PostHog
 * organisation and project ("houle.ai website", EU cloud):
 * - posthog-js is imported dynamically on the first interaction (or 15 s after
 *   load for readers), in idle time, so it stays out of the first-render bundle (never at instrumentation time);
 * - consent (hasEffectiveConsent) is read when each event leaves: stored
 *   choice first, otherwise the default, granted everywhere since 23.11.2026
 *   (ignoring the banner = accepting): localStorage+cookie. "Refuser" →
 *   memory persistence, identifiers wiped, no replay (DECISIONS.md
 *   23.11.2026), and no attribution: before_send strips referrer, campaign
 *   and click ids and URL queries (stripAttributionProps), the landing
 *   snapshot and attribution-bearing queued calls are discarded;
 * - autocapture (never input values), heatmaps, dead and rage clicks, web
 *   vitals, page leave with scroll depth;
 * - session replay only for persistent visitors, all inputs masked, and never
 *   on pages carrying client data (isReplayExcluded). Elements marked
 *   `ph-no-capture` (forms, chat transcripts) are blocked from replay and
 *   autocapture everywhere.
 * Calls made before the library is ready are queued, then replayed.
 * Never on an internal device (?interne=1) or on localhost (isPostHogBlocked,
 * consent-mode.ts): nothing loads and every call is dropped.
 */
import { hasEffectiveConsent, isPostHogBlocked } from "@/src/lib/consent-mode";
import { isReplayExcluded } from "@/src/lib/replay-policy";
import { afterFirstInteraction } from "@/src/lib/after-interaction";
import { hasAttribution, stripAttributionProps } from "@/src/lib/measurement-gate";

type Props = Record<string, unknown>;
type PostHogLike = {
  init: (token: string, config: Record<string, unknown>) => unknown;
  capture: (event: string, props?: Props) => unknown;
  identify: (id: string, props?: Props) => unknown;
  reset: () => unknown;
  captureException: (error: unknown) => unknown;
  set_config: (config: Record<string, unknown>) => unknown;
  startSessionRecording: (override?: unknown) => unknown;
  stopSessionRecording: () => unknown;
  sessionRecordingStarted: () => boolean;
};
type Call = [keyof Pick<PostHogLike, "capture" | "identify" | "reset" | "captureException">, unknown[]];

const TOKEN = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST;

let instance: PostHogLike | null = null;
let loading: Promise<void> | null = null;
let landing: { url: string; referrer: string } | null = null;
const queue: Call[] = [];
const MAX_QUEUE = 100;
const CLICK_EVENTS = new Set(["$autocapture", "$rageclick", "$dead_click", "$copy_autocapture", "$$heatmap"]);

const persistence = () => (hasEffectiveConsent() ? "localStorage+cookie" : "memory");

/** Starts or stops the replay for the current page and consent. */
export function syncSessionRecording() {
  if (!instance || typeof window === "undefined") return;
  try {
    const want =
      hasEffectiveConsent() &&
      !isPostHogBlocked() &&
      !isReplayExcluded(window.location.hostname, window.location.pathname);
    const started = instance.sessionRecordingStarted();
    if (want && !started) instance.startSessionRecording({ sampling: true, linked_flag: true });
    else if (!want && started) instance.stopSessionRecording();
  } catch {}
}

function wipeIdentifiers() {
  if (!instance) return;
  try {
    instance.reset();
    const key = `ph_${TOKEN}_posthog`;
    window.localStorage.removeItem(key);
    window.localStorage.removeItem(`${key}__flags`);
    document.cookie = `${key}=; Max-Age=0; path=/`;
    document.cookie = `${key}=; Max-Age=0; path=/; domain=.${location.hostname.replace(/^www\./, "")}`;
  } catch {}
}

async function load() {
  if (!TOKEN || !HOST || typeof window === "undefined" || isPostHogBlocked()) return;
  const { default: posthog } = await import("posthog-js");
  posthog.init(TOKEN, {
    api_host: HOST,
    ui_host: "https://eu.posthog.com",
    defaults: "2026-05-30",
    capture_exceptions: true,
    persistence: persistence(),
    autocapture: { capture_copied_text: false },
    capture_pageview: "history_change",
    capture_pageleave: true,
    enable_heatmaps: true,
    capture_dead_clicks: true,
    rageclick: true,
    capture_performance: { web_vitals: true, network_timing: true },
    // Replay is started by syncSessionRecording only (consent + page check).
    disable_session_recording: true,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: ".ph-mask, [data-ph-mask]",
      blockSelector: ".ph-no-capture",
      recordCrossOriginIframes: false,
    },
    // Consent, internal device and pages with client data (beforeSend).
    before_send: beforeSend,
    debug: process.env.NODE_ENV === "development",
  });
  instance = posthog as unknown as PostHogLike;
  // Visitor navigated before PostHog arrived: keep the landing page, referrer
  // and UTM parameters as a pageview of their own, unless they refused
  // meanwhile (consent read again now).
  const pending = landingPageview(landing, window.location.href, hasEffectiveConsent());
  landing = null;
  if (pending) instance.capture("$pageview", pending);
  for (const [method, args] of queue.splice(0)) {
    try {
      (instance[method] as (...a: unknown[]) => unknown)(...args);
    } catch {}
  }
  syncSessionRecording();
}

/**
 * Last filter before an event leaves PostHog: nothing on an internal device,
 * no click or heatmap events on pages with client data, and after « Refuser »
 * (consent read now, automatic events included) no attribution.
 */
export function beforeSend<T extends { event?: string } | null>(event: T): T | null {
  if (typeof window === "undefined") return null;
  if (isPostHogBlocked()) return null;
  const { hostname, pathname } = window.location;
  if (event && CLICK_EVENTS.has(event.event || "") && isReplayExcluded(hostname, pathname)) return null;
  // « Refuser »: the event still leaves (memory persistence), without attribution.
  if (event && !hasEffectiveConsent()) return stripAttributionProps(event);
  return event;
}

/** Consent changed (this tab or another one). */
function onConsentChange() {
  if (!hasEffectiveConsent()) {
    // Withdrawn: the landing snapshot and attribution-bearing pending calls are discarded.
    landing = null;
    const kept = queue.filter(([, args]) => !hasAttribution(args));
    queue.length = 0;
    queue.push(...kept);
  }
  if (!instance) return;
  const next = persistence();
  instance.set_config({ persistence: next });
  // Consent withdrawn: no replay, drop the identifiers stored meanwhile.
  if (next === "memory") wipeIdentifiers();
  syncSessionRecording();
}

let listening = false;
function listenToConsent() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("cookie-consent-changed", onConsentChange);
}

/**
 * Pageview to replay for the landing page (URL, referrer, utm_*), or null:
 * nothing after a refusal, nothing if the visitor is still on that page.
 */
export function landingPageview(
  snapshot: { url: string; referrer: string } | null,
  currentHref: string,
  consented: boolean,
): Props | null {
  if (!snapshot || !consented || snapshot.url === currentHref) return null;
  const props: Props = { $current_url: snapshot.url, $referrer: snapshot.referrer };
  try {
    new URL(snapshot.url).searchParams.forEach((v, k) => {
      if (/^utm_(source|medium|campaign|term|content)$/.test(k)) props[k] = v;
    });
  } catch {}
  return props;
}

/** Test hook: the landing snapshot still waiting for PostHog. */
export function pendingLandingForTests() {
  return landing;
}

/** Test hook: calls waiting for PostHog. */
export function pendingQueueForTests(): ReadonlyArray<Call> {
  return queue;
}

/** Test hook: a stand-in for the loaded library (records what it receives). */
export function setPostHogInstanceForTests(fake: PostHogLike | null) {
  // Same state as after load(): instance set, consent listener registered.
  listenToConsent();
  instance = fake;
}

/** Test hook: forget the loader state (instance, loading, landing, queue, listener). */
export function resetPostHogForTests() {
  instance = null;
  loading = null;
  landing = null;
  queue.length = 0;
  listening = false;
}

/** Starts PostHog on the first interaction, or 15 s after load for readers. */
export function startPostHogAfterLoad() {
  if (typeof window === "undefined" || isPostHogBlocked()) return;
  listenToConsent();
  if (loading || instance) return;
  // Landing page and referrer as seen at hydration, before any navigation;
  // never kept after a refusal, discarded if the visitor refuses before
  // PostHog has loaded.
  landing = hasEffectiveConsent() ? { url: window.location.href, referrer: document.referrer } : null;
  loading = new Promise<void>((resolve) => {
    const go = () => {
      load()
        .catch(() => {})
        .finally(resolve);
    };
    afterFirstInteraction(() => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(go, { timeout: 3000 });
      else window.setTimeout(go, 1);
    });
  });
}

function call(method: Call[0], args: unknown[]) {
  if (typeof window === "undefined" || isPostHogBlocked()) return;
  // Consent read when the call is made: after « Refuser », no attribution.
  if (!hasEffectiveConsent()) args = stripAttributionProps(args);
  if (instance) {
    try {
      (instance[method] as (...a: unknown[]) => unknown)(...args);
    } catch {}
    return;
  }
  if (queue.length < MAX_QUEUE) queue.push([method, args]);
  startPostHogAfterLoad();
}

/** Same calls as the posthog-js singleton used before (capture, identify, reset, captureException). */
const posthog = {
  capture: (event: string, props?: Props) => call("capture", [event, props]),
  identify: (id: string, props?: Props) => call("identify", [id, props]),
  reset: () => call("reset", []),
  captureException: (error: unknown) => call("captureException", [error]),
};

export default posthog;
