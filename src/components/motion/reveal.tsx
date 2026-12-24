"use client";

import * as React from "react";
import { cn } from "@/src/lib/utils";

type RevealOrigin = "bottom" | "top" | "left" | "right";

type RevealProps = {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  distance?: number;
  once?: boolean;
  /** Kept for API compatibility; reveal starts as soon as the block enters the viewport. */
  amount?: number;
  from?: RevealOrigin;
};

function getInitialTransform(from: RevealOrigin, distance: number) {
  switch (from) {
    case "top":
      return `translate3d(0, ${-distance}px, 0)`;
    case "left":
      return `translate3d(${-distance}px, 0, 0)`;
    case "right":
      return `translate3d(${distance}px, 0, 0)`;
    case "bottom":
    default:
      return `translate3d(0, ${distance}px, 0)`;
  }
}

/**
 * Scroll reveal without a motion library.
 *
 * The server HTML is always visible, and the element is never swapped after
 * hydration (the former framer-motion version remounted every block into an
 * opacity-0, blurred copy, which hid the hero and re-triggered LCP). Only a
 * block that is still below the viewport when the page hydrates is hidden,
 * then faded in when it scrolls into view. Reduced motion: nothing moves.
 */
export default function Reveal({
  children,
  className,
  delay = 0,
  duration = 0.6,
  distance = 26,
  once = true,
  from = "bottom",
}: RevealProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [state, setState] = React.useState<"static" | "hidden" | "shown">("static");

  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Visible (or already scrolled past) at hydration: never hide it.
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    setState("hidden");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setState("shown");
            if (once) observer.disconnect();
          } else if (!once) {
            setState("hidden");
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [once]);

  const style: React.CSSProperties | undefined =
    state === "static"
      ? undefined
      : {
          opacity: state === "shown" ? 1 : 0,
          transform: state === "shown" ? "none" : getInitialTransform(from, distance),
          transition:
            state === "shown"
              ? `opacity ${duration}s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s, transform ${duration}s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s`
              : "none",
        };

  return (
    <div ref={ref} className={cn(className)} style={style}>
      {children}
    </div>
  );
}
