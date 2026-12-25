"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CookieIcon } from "@/src/components/icons/CookieIcon";
import {
  CONSENT_KEY,
  normaliseStoredConsent,
  readStoredConsentValue,
  rememberConsentChoice,
  saveConsentChoice,
  updateConsentMode,
  type StoredConsent,
} from "@/src/lib/consent-mode";

type Props = {
  nonce?: string;
  locale?: string;
  labels: {
    Title: string;
    Text: string;
    LearnMore: string;
    Accept: string;
    Decline: string;
    Manage: string;
    Minimal?: string;
    Full?: string;
  };
};

type ConsentValue = StoredConsent;

function getStoredConsent(): ConsentValue | null {
  return readStoredConsentValue();
}

/** Memory first (holds when storage is blocked), then cookie and localStorage. */
function setConsent(value: ConsentValue) {
  saveConsentChoice(value);
}

export default function CookieConsent({ locale = "fr", labels }: Props) {
  const [consent, setConsentState] = useState<ConsentValue | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const manageBtnRef = useRef<HTMLButtonElement | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const focusWithoutScroll = (el: HTMLElement | null) => {
    if (!el) return;
    try {
      // @ts-ignore - older TS lib definitions miss FocusOptions
      el.focus({ preventScroll: true });
    } catch {
      const win = typeof window !== "undefined" ? window : null;
      const x = win?.scrollX ?? 0;
      const y = win?.scrollY ?? 0;
      el.focus?.();
      if (win && (win.scrollX !== x || win.scrollY !== y)) {
        win.scrollTo(x, y);
      }
    }
  };

  useEffect(() => {
    const stored = getStoredConsent();
    if (stored === "declined") {
      setConsent("minimal");
      setConsentState("minimal");
    } else {
      setConsentState(stored);
    }
    const handler = () => {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConsentState(null);
    };
    // Choice made in another tab: apply it here too (Consent Mode, banner,
    // and listeners such as GTM loading and attribution storage).
    const onStorage = (e: StorageEvent) => {
      if (e.key !== CONSENT_KEY) return;
      const value = getStoredConsent();
      if (!value) return;
      rememberConsentChoice(normaliseStoredConsent(value));
      setConsentState(value);
      updateConsentMode(normaliseStoredConsent(value) ?? "refused");
      try {
        window.dispatchEvent(
          new CustomEvent("cookie-consent-changed", { detail: value }),
        );
      } catch {}
    };
    window.addEventListener("open-cookie-settings", handler);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("open-cookie-settings", handler);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  // Minimal focus trap when the dialog is open
  useEffect(() => {
    if (consent !== null) return; // only when banner is visible
    const root = dialogRef.current;
    if (!root) return;
    const focusable = root.querySelectorAll<HTMLElement>(
      'a[href], button, textarea, input, select, [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    // Focus the panel itself (no ring until the visitor presses Tab) and avoid
    // scrolling the page to the bottom.
    focusWithoutScroll(root);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      if (focusable.length === 0) return;
      if (e.shiftKey) {
        if (document.activeElement === first || document.activeElement === root) {
          focusWithoutScroll(last ?? null);
          e.preventDefault();
        }
      } else {
        if (document.activeElement === last) {
          focusWithoutScroll(first ?? null);
          e.preventDefault();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [consent]);

  useEffect(() => {
    try {
      window.dispatchEvent(
        new CustomEvent("cookie-consent-visibility", {
          detail: consent === null ? "banner" : "manage",
        })
      );
    } catch {
      // Ignore event dispatch failures in restricted browsing contexts.
    }
  }, [consent]);

  const restoreFocus = () => {
    const previous = opener.current;
    opener.current = null;
    setTimeout(() => {
      // On narrow screens the footer link replaces the floating settings button.
      const target = previous?.isConnected ? previous : manageBtnRef.current;
      if (target?.getClientRects().length) focusWithoutScroll(target);
    }, 0);
  };

  const accept = () => {
    setConsent("accepted");
    setConsentState("accepted");
    try {
      window.dispatchEvent(
        new CustomEvent("cookie-consent-changed", { detail: "accepted" })
      );
    } catch {}
    updateConsentMode("accepted");
    restoreFocus();
  };
  const enableMinimal = () => {
    setConsent("minimal");
    setConsentState("minimal");
    try {
      window.dispatchEvent(
        new CustomEvent("cookie-consent-changed", { detail: "minimal" })
      );
    } catch {}
    updateConsentMode("refused");
    restoreFocus();
  };

  const legalCookiesHref = `/${locale}/legal/cookies/`;
  const minimalLabel = labels.Minimal || labels.Decline || "Refuse";
  const fullLabel = labels.Full || labels.Accept || "Full consent";

  return (
    <>
      {/* Floating manage button: available after initial decision, and also before decision if user wants to open banner proactively. Hidden while banner is visible. */}
      {consent !== null && (
        <button
          type="button"
          ref={manageBtnRef}
          onClick={() => {
            try {
              window.dispatchEvent(new CustomEvent("open-cookie-settings"));
            } catch {}
          }}
          className="dock-left group z-40 inline-flex size-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          data-cookie-manage="true"
          aria-label={labels.Manage}
        >
          <span
            className="flex size-9 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors duration-200 group-hover:text-foreground"
            aria-hidden="true"
          >
            <CookieIcon className="size-5" />
          </span>
          <span className="sr-only">{labels.Manage}</span>
        </button>
      )}

      {/* GA4 itself is loaded for every visitor by the consent bootstrap in
          app/layout.tsx (Consent Mode v2 with regional defaults). This
          component only stores the choice and sends consent updates. */}

      {/* Banner */}
      {consent === null && (
        <div
          className="fixed inset-x-0 bottom-0 z-50"
          data-cookie-banner="true"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-consent-title"
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            className="mx-2 mb-2 max-w-4xl rounded-lg border border-border bg-card p-3 text-card-foreground shadow-lg outline-none sm:mx-auto sm:mb-4 sm:p-4"
          >
            <div className="flex flex-col gap-2 sm:gap-3 md:flex-row md:items-center md:justify-between">
              <div className="text-xs leading-snug sm:text-sm sm:leading-relaxed">
                <p id="cookie-consent-title" className="mb-0.5 font-medium sm:mb-1">
                  {labels.Title}
                </p>
                <p>
                  {labels.Text}{" "}
                  <Link
                    href={legalCookiesHref}
                    className="underline"
                    prefetch={false}
                    aria-label={`${labels.LearnMore} - ${labels.Title}`}
                  >
                    {labels.LearnMore}
                  </Link>
                  .
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={enableMinimal}
                  className="inline-flex flex-1 items-center justify-center rounded-md border border-input bg-transparent px-3 py-1.5 text-sm hover:bg-muted sm:flex-none sm:py-2"
                >
                  {minimalLabel}
                </button>
                <button
                  type="button"
                  onClick={accept}
                  className="inline-flex flex-1 items-center justify-center rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 sm:flex-none sm:py-2"
                >
                  {fullLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
