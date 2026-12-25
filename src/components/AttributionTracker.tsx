"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  recordAttributionPage,
  syncAttributionStorage,
} from "@/src/lib/attribution";
import { hasEffectiveConsent } from "@/src/lib/consent-mode";

/**
 * Keeps the first-party lead attribution (src/lib/attribution.ts) up to date
 * across client-side navigation, only under effective consent (granted unless
 * the visitor refused). A refusal, in this tab or another one (the banner
 * re-dispatches cookie-consent-changed on the storage event), wipes memory
 * and storage at once.
 */
export default function AttributionTracker() {
  const pathname = usePathname();

  useEffect(() => {
    recordAttributionPage(pathname || "/", hasEffectiveConsent());
  }, [pathname]);

  useEffect(() => {
    const onChange = () => {
      const consented = hasEffectiveConsent();
      syncAttributionStorage(consented);
      // Accepted after a refusal: start again from the current page.
      if (consented) recordAttributionPage(window.location.pathname, true);
    };
    window.addEventListener("cookie-consent-changed", onChange);
    return () => window.removeEventListener("cookie-consent-changed", onChange);
  }, []);

  return null;
}
