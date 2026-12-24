/**
 * Guard: static files at the root of public/ (logos, icons declared in
 * JSON-LD and manifests) are served directly, never redirected by the
 * locale middleware (icon-512.png answered 308 -> /fr/icon-512.png/).
 */
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

test("the middleware matcher skips every root file of public/", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "middleware.ts"), "utf8");
  const m = src.match(/matcher:\s*\[\s*"([^"]+)"/);
  assert.ok(m, "matcher not found");
  const matcher = new RegExp(`^${m[1].replace(/\\\\/g, "\\")}$`);
  assert.ok(matcher.test("/fr/contact/"), "pages still go through the middleware");
  const files = fs
    .readdirSync(path.join(process.cwd(), "public"), { withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => `/${d.name}`);
  assert.deepEqual(files.filter((f) => matcher.test(f)), []);
});
