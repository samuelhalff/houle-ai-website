import assert from "node:assert/strict";
import test from "node:test";

import { pickLocale } from "./accept-language.ts";

const SITE = ["fr", "en", "de", "es", "pt"];
const cases: [string | null, string][] = [
  [null, "fr"],
  ["", "fr"],
  ["de-CH,de;q=0.9,en;q=0.8", "de"],
  // Weights win over header order.
  ["en;q=0.3,de;q=0.9", "de"],
  ["it,en;q=0.5,fr;q=0.8", "fr"],
  // Unsupported languages only: French fallback.
  ["it-CH,it;q=0.9,ja;q=0.5", "fr"],
  // Region subtags fall back to the primary language.
  ["pt-BR", "pt"],
  ["es-419,es;q=0.9", "es"],
  // Ties keep header order.
  ["es;q=0.5,pt;q=0.5", "es"],
  // q=0 excludes; a later wildcard does not bring it back.
  ["en;q=0,fr;q=0,*;q=0.1", "de"],
  ["it,fr;q=0", "en"],
  ["en;q=0,de;q=0.2", "de"],
  // Malformed weights are ignored, not treated as 1.
  ["en;q=abc,de;q=0.4", "de"],
  ["en;q=1.5,es;q=0.4", "es"],
  // Wildcard first: fallback.
  ["*,en;q=0.5", "fr"],
  ["EN-gb", "en"],
];

for (const [header, expected] of cases) {
  test(`Accept-Language ${JSON.stringify(header)} -> ${expected}`, () => {
    assert.equal(pickLocale(header, SITE), expected);
  });
}

test("middleware uses pickLocale for unprefixed URLs", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync("middleware.ts", "utf8");
  assert.match(src, /pickLocale\(request\.headers\.get\("accept-language"\), locales\)/);
});
