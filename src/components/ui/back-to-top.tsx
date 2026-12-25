"use client";

import { useEffect, useState } from "react";

const labels = { fr: "Haut de page", en: "Back to top", de: "Nach oben", es: "Volver arriba", pt: "Voltar ao topo" };

export default function BackToTop({ threshold = 600, locale }: { threshold?: number; locale: keyof typeof labels }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);

  return (
    <button
      type="button"
      aria-label={labels[locale]}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })}
      className={`dock-above-right z-30 rounded-full border bg-background/80 backdrop-blur px-3 py-2 shadow-md transition-all hover:shadow-lg active:scale-95 data-[state=open]:animate-in ${
        visible ? "opacity-100" : "invisible opacity-0 pointer-events-none"
      }`}
    >
      <svg
        className="size-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 19V5" />
        <path d="m5 12 7-7 7 7" />
      </svg>
    </button>
  );
}
