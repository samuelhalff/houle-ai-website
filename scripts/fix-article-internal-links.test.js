const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { fixLocaleLinks, fixMalformedInternalMarkdownLinks } = require("./fix-article-internal-links");

test("article links point straight at a 200 page in the article language", () => {
  const cases = [
    ["[houle.ai](https://houle.ai)", "en", "[houle.ai](https://houle.ai/en/)"],
    ["[accueil](/)", "de", "[accueil](/de/)"],
    ["[contact](/contact)", "es", "[contact](/es/contact/)"],
    ["[équipe](/team)", "fr", "équipe"],
    ["[Ark Fiduciaire](https://houle.ai/fr/)", "fr", "Ark Fiduciaire"],
    ["[guide](/fr/ressources/articles/x/)", "fr", "[guide](/fr/ressources/articles/x/)"],
  ];
  for (const [input, locale, expected] of cases) assert.equal(fixLocaleLinks(input, locale), expected, input);
});

test("the published corpus needs no fix (every locale)", () => {
  for (const locale of ["fr", "en", "de", "es", "pt"]) {
    const file = path.join(__dirname, "..", "src", "translations", locale, "ressources.json");
    const { Articles } = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const a of Articles) {
      for (const text of [a.content, a.description, ...(a.faq || []).map((f) => f.a)]) {
        if (typeof text !== "string") continue;
        assert.equal(fixLocaleLinks(fixMalformedInternalMarkdownLinks(text), locale), text, `${locale}/${a.slug}`);
      }
    }
  }
});
