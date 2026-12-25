/**
 * Guard: the sticky mobile CTA renders one interactive element, a tracked
 * link styled as a button (never a <button> inside an <a>), as ContactCta.
 */
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import StickyMobileCta from "./StickyMobileCta";

test("sticky mobile CTA: one anchor, no nested button", () => {
  const html = renderToStaticMarkup(
    React.createElement(StickyMobileCta, { href: "/fr/contact/", label: "Nous contacter", cta: "sticky", targetId: "hero" }),
  );
  const anchors = html.match(/<a\b/g) || [];
  assert.equal(anchors.length, 1, html);
  assert.doesNotMatch(html, /<button\b/, "no <button> element at all");
  assert.match(html, /<a\b[^>]*href="\/fr\/contact\/?"[^>]*>\s*<span>Nous contacter<\/span>\s*<\/a>/, html);
  // Styled as the button (asChild passes the button classes to the link).
  assert.match(html, /<a\b[^>]*class="[^"]*rounded-full/, html);
});
