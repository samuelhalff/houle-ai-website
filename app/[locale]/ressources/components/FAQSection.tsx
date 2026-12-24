import React from "react";
import PageFaq from "@/src/components/seo/PageFaq";

interface FAQItem {
  q: string;
  a: string;
}

/** Resources hub FAQ: the shared implementation (src/components/seo/PageFaq.tsx). */
export default function FAQSection({
  faq,
  nonce,
}: {
  faq: { Title?: string; Items?: FAQItem[] };
  locale?: string;
  nonce?: string;
}) {
  if (!faq?.Items || !faq.Items.length) return null;
  return (
    <PageFaq
      compact
      className="mb-24 mt-20"
      nonce={nonce}
      title={faq.Title || "Frequently asked questions"}
      items={faq.Items.map((item) => ({ question: item.q, answer: item.a }))}
    />
  );
}
