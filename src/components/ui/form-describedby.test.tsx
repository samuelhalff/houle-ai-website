/**
 * Guard (after2 scorings, 25.12.2026): a form control only points
 * aria-describedby at elements that exist. Before, every control referenced
 * a description id even when no description was rendered (six dangling
 * references on /contact).
 */
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useForm } from "react-hook-form";

import { Form, FormControl, FormDescription, FormField, FormItem } from "./form";

function Demo({ withDescription }: { withDescription: boolean }) {
  const form = useForm({ defaultValues: { name: "" } });
  const F = Form as any, Field = FormField as any;
  return React.createElement(
    F,
    form,
    React.createElement(Field, {
      control: form.control,
      name: "name",
      render: ({ field }: { field: Record<string, unknown> }) =>
        React.createElement(
          FormItem,
          { hasDescription: withDescription },
          React.createElement(FormControl, null, React.createElement("input", field)),
          withDescription ? React.createElement(FormDescription, null, "Hint") : null,
        ),
    }),
  );
}

function danglingReferences(html: string): string[] {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const refs = [...html.matchAll(/aria-(?:describedby|labelledby)="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/));
  return refs.filter((r) => !ids.has(r));
}

test("a control without description or error carries no aria-describedby", () => {
  const html = renderToStaticMarkup(React.createElement(Demo, { withDescription: false }));
  assert.doesNotMatch(html, /aria-describedby/, html);
});

test("a control with a description points at it, and the id exists", () => {
  const html = renderToStaticMarkup(React.createElement(Demo, { withDescription: true }));
  assert.match(html, /aria-describedby="[^"]+-form-item-description"/, html);
  assert.deepEqual(danglingReferences(html), []);
});

test("contact form: only the message item declares a description, and it renders one", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "src/components/ui/contact-form.tsx"), "utf8");
  const declared = src.match(/<FormItem hasDescription>/g) ?? [];
  const descriptions = src.match(/<FormDescription\b/g) ?? [];
  assert.equal(declared.length, descriptions.length, "one hasDescription per FormDescription");
  // No native maxLength on the message: it would cut pasted text silently and
  // count spaces the validation trims; the counter and the error say the limit.
  assert.doesNotMatch(src, /maxLength=\{CONTACT_MESSAGE_MAX\}/, "no silent truncation of the message");
  assert.match(src, /\{messageLength\}\/\{CONTACT_MESSAGE_MAX\}/, "visible counter");
});
