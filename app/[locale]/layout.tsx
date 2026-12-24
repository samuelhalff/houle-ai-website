import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import NavbarClient from "@/src/components/navigation/NavbarClient";
import Footer from "@/app/[locale]/shared/footer";
import WhatsAppButton from "@/src/components/WhatsAppButton";
import { locales, isLocale, type Locale } from "@/src/lib/i18n-locales";
import { getNavData } from "@/src/lib/catalogue";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params: paramsPromise,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await paramsPromise;
  if (!isLocale(locale)) {
    notFound();
  }

  const activeLocale: Locale = locale;

  const navData = getNavData(activeLocale);

  return (
    <div data-locale={activeLocale} lang={activeLocale}>
      <NavbarClient locale={activeLocale} navData={navData} />
      <main id="main-content" role="main">
        {children}
      </main>
      <WhatsAppButton locale={activeLocale} />
      <Suspense fallback={<div className="h-64 bg-muted" aria-hidden="true" />}>
        <Footer locale={activeLocale} />
      </Suspense>
    </div>
  );
}
