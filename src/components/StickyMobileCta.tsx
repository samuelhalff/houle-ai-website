"use client";

import { useEffect, useState } from "react";
import TrackedLink from "@/src/components/ui/tracked-link";
import { Button } from "@/src/components/ui/button";

/**
 * Mobile-only CTA pinned to the bottom of the screen. Hidden until the CTA
 * with `targetId` has scrolled out of view, so the page never shows two at once. Only shown while moving back up the page.
 */
export default function StickyMobileCta({
  href,
  label,
  cta,
  targetId,
}: {
  href: string;
  label: string;
  cta: string;
  targetId: string;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // The hero node can be swapped after hydration (Reveal), so look it up on
    // every check instead of holding a reference.
    let frame = 0;
    let lastY = window.scrollY;
    const check = () => {
      frame = 0;
      const target = document.getElementById(targetId);
      const y = window.scrollY;
      if (Math.abs(y - lastY) < 8) return;
      setShow(y < lastY && !!target && target.getBoundingClientRect().bottom < 0);
      lastY = y;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(check);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    check();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [targetId]);

  return (
    <div
      aria-hidden={!show}
      className={`dock-center z-40 transition-opacity duration-200 sm:hidden ${
        show ? "opacity-100" : "pointer-events-none invisible opacity-0"
      }`}
    >
      {/* One interactive element: the tracked link styled as a button (as ContactCta). */}
      <Button asChild size="lg" variant="brand" className="h-auto min-h-11 w-full whitespace-normal rounded-full px-3 text-sm shadow-lg">
        <TrackedLink cta={cta} href={href} prefetch={false} tabIndex={show ? 0 : -1}>
          <span>{label}</span>
        </TrackedLink>
      </Button>
    </div>
  );
}
