"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import ContactChannelLink from "@/src/components/ui/contact-channel-link";
import { WhatsAppIcon } from "@/src/components/icons/WhatsAppIcon";
import { getWhatsAppContent, getWhatsAppLink } from "@/src/lib/whatsapp";
import type { Locale } from "@/src/lib/i18n-locales";
import { cn } from "@/src/lib/utils";
import { trackEvent } from "@/src/lib/analytics";

const ENTRANCE_ANIMATION_DELAY = 180;

type Props = { locale: Locale; subjects?: Record<string, string> };

function useOfferSubject(subjects: Props["subjects"]) {
  // Offer pages prefill their own name (subjects: path without locale → name, from the catalogue).
  const pathname = usePathname() || "";
  const rest = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "").replace(/\/?$/, "/");
  return subjects ? Object.entries(subjects).find(([path]) => rest.startsWith(path))?.[1] : undefined;
}

export function FooterWhatsApp({ locale, subjects }: Props) {
  const subject = useOfferSubject(subjects);
  return (
    <ContactChannelLink
      href={getWhatsAppLink(locale, subject)}
      channel="whatsapp"
      placement="footer"
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <WhatsAppIcon className="size-4 text-[#25d366]" />
      {getWhatsAppContent(locale).footerLabel}
    </ContactChannelLink>
  );
}

/**
 * Floating WhatsApp button, right slot of the floating dock (app/globals.css).
 * Hidden while the cookie banner covers the bottom of the screen.
 */
export default function WhatsAppButton({ locale, subjects }: Props) {
  const subject = useOfferSubject(subjects);
  const [isReady, setIsReady] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(false);

  useEffect(() => {
    const update = () =>
      setBannerVisible(
        !!document.querySelector("[data-cookie-banner='true']")
      );

    const timer = window.setTimeout(
      () => setIsReady(true),
      ENTRANCE_ANIMATION_DELAY
    );
    const scheduleUpdate = () => window.requestAnimationFrame(update);

    update();
    window.addEventListener("cookie-consent-changed", scheduleUpdate);
    window.addEventListener("cookie-consent-visibility", scheduleUpdate);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("cookie-consent-changed", scheduleUpdate);
      window.removeEventListener("cookie-consent-visibility", scheduleUpdate);
    };
  }, []);

  const copy = getWhatsAppContent(locale);
  const href = getWhatsAppLink(locale, subject);

  return (
    <aside aria-label={copy.floatingAriaLabel}>
    <a
      href={href}
      onClick={() =>
        trackEvent("contact_channel_click", {
          channel: "whatsapp",
          placement: "floating_button",
        })
      }
      target="_blank"
      rel="noopener noreferrer"
      aria-label={copy.floatingAriaLabel}
      aria-hidden={bannerVisible}
      tabIndex={bannerVisible ? -1 : 0}
      className={cn(
        "dock-right group z-40 inline-flex size-12 items-center justify-center rounded-full border border-white/70 text-white transition-all duration-300",
        "bg-[linear-gradient(180deg,#2CD96B_0%,#25D366_100%)] shadow-[0_12px_30px_-16px_rgba(37,211,102,0.95)]",
        "hover:-translate-y-0.5 hover:shadow-[0_16px_35px_-18px_rgba(37,211,102,1)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2",
        "motion-reduce:transform-none motion-reduce:transition-none",
        isReady && !bannerVisible
          ? "translate-y-0 scale-100 opacity-100"
          : "pointer-events-none invisible translate-y-6 scale-95 opacity-0"
      )}
    >
      <span
        className="absolute inset-0 rounded-full bg-[#25D366]/20 blur-lg transition-opacity duration-300 group-hover:opacity-80"
        aria-hidden="true"
      />
      <span
        className="absolute inset-0 rounded-full bg-white/12"
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute right-[calc(100%+0.75rem)] top-1/2 hidden -translate-y-1/2 rounded-full border bg-background/95 px-3 py-1.5 text-xs font-medium text-foreground opacity-0 shadow-sm transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 sm:block"
        aria-hidden="true"
      >
        {copy.floatingLabel}
      </span>
      <WhatsAppIcon className="relative size-5 text-white" />
    </a>
    </aside>
  );
}
