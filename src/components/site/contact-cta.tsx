import type { ReactNode } from "react";
import TrackedLink from "@/src/components/ui/tracked-link";
import { Button } from "@/src/components/ui/button";
import { cn } from "@/src/lib/utils";
import { contactHref, type ContactIntent } from "@/src/data/contact-intents";

type ContactCtaProps = {
  locale: string;
  /** `cta` parameter of the GA4 `cta_click` event; unique per placement. */
  cta: string;
  /** Offer the visitor is reading; prefilled in the contact form. */
  intent?: ContactIntent;
  children: ReactNode;
  /** primary: dark pill; brand: brand-colour pill (home hero); secondary: outline. */
  variant?: "primary" | "brand" | "secondary";
  className?: string;
  id?: string;
};

/**
 * The one contact call to action: a single tracked link styled as a button
 * (never a <button> inside an <a>), carrying the offer intent to /contact.
 * Guard: scripts/commercial-journey.test.js.
 */
export default function ContactCta({ locale, cta, intent, children, variant = "primary", className, id }: ContactCtaProps) {
  return (
    <Button
      asChild
      size="lg"
      variant={variant === "primary" ? "default" : variant}
      className={cn(
        variant === "secondary"
          ? "btn-secondary-cta rounded-full px-8 text-base"
          : variant === "brand"
            ? "btn-main-cta rounded-full px-8 text-base"
            : "btn-main-cta rounded-full bg-foreground px-8 text-base text-background",
        "h-auto min-h-11 max-w-full whitespace-normal py-2 text-center",
        className,
      )}
    >
      <TrackedLink id={id} cta={cta} href={contactHref(locale, intent)} prefetch={false}>
        {children}
      </TrackedLink>
    </Button>
  );
}

/**
 * Price or quotation basis and next step, shown next to the first contact
 * action of an offer page.
 */
export function OfferNote({ basis, next, className }: { basis: string; next: string; className?: string }) {
  return (
    <div className={cn("max-w-[60ch] space-y-1 text-sm leading-6 text-muted-foreground", className)} data-offer-note>
      <p className="font-medium text-foreground">{basis}</p>
      <p>{next}</p>
    </div>
  );
}
