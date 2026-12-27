import type { ReactNode } from "react";
import { cn } from "@/src/lib/utils";

type RevealOrigin = "bottom" | "top" | "left" | "right";
type RevealProps = {
  children: ReactNode;
  className?: string;
  // Retained for compatibility with callers. Content must never be concealed
  // by a scroll-triggered animation.
  delay?: number;
  duration?: number;
  distance?: number;
  once?: boolean;
  amount?: number;
  from?: RevealOrigin;
};

/**
 * Stable layout wrapper: all page information is visible in the server HTML
 * and stays visible after hydration, including when focused by keyboard or
 * linked via a fragment. Explicit, user-controlled product demos are separate.
 */
export default function Reveal({ children, className }: RevealProps) {
  return <div className={cn(className)}>{children}</div>;
}
