"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * New pages open at the top on client-side navigation (same fix as
 * ark-fid.ch). `behavior: "instant"` bypasses the global
 * `scroll-behavior: smooth`, which could leave a new page at the previous
 * scroll position. Not on the first load, not for links to an anchor (#id),
 * and not on back/forward, where the browser restores the position.
 */
export default function ScrollToTop() {
  const pathname = usePathname();
  const first = useRef(true);
  const historyMove = useRef(false);

  useEffect(() => {
    const onPop = () => {
      historyMove.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (historyMove.current) {
      historyMove.current = false;
      return;
    }
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
