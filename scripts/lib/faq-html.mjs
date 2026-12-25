/**
 * Reads the FAQ of a server-rendered page: the visible <details data-faq>
 * items (question = <summary> text, answer = the rest) and every FAQPage
 * JSON-LD object. Shared by the component test (PageFaq.test.tsx) and the
 * built-site crawl (scripts/check-built-site.mjs). No dependencies.
 */

export function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

export function textOf(html) {
  return decodeEntities(html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

const norm = (s) => String(s).replace(/\s+/g, " ").trim();

function collectSchemas(node, out) {
  if (Array.isArray(node)) {
    for (const item of node) collectSchemas(item, out);
    return;
  }
  if (!node || typeof node !== "object") return;
  const type = node["@type"];
  if (type === "FAQPage" || (Array.isArray(type) && type.includes("FAQPage"))) out.push(node);
  if (Array.isArray(node["@graph"])) collectSchemas(node["@graph"], out);
}

export function extractJsonLd(html) {
  const out = [];
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html))) {
    try {
      out.push(JSON.parse(match[1]));
    } catch {
      out.push({ "@invalid": match[1].slice(0, 200) });
    }
  }
  return out;
}

export function extractFaq(html) {
  const visible = [];
  const re = /<details\b[^>]*\bdata-faq\b[^>]*>([\s\S]*?)<\/details>/gi;
  let match;
  while ((match = re.exec(html))) {
    const inner = match[1];
    const summary = /<summary\b[^>]*>([\s\S]*?)<\/summary>/i.exec(inner);
    const question = summary ? textOf(summary[1]) : "";
    const answer = textOf(summary ? inner.slice(summary.index + summary[0].length) : inner);
    visible.push({ question, answer });
  }
  const schemas = [];
  collectSchemas(extractJsonLd(html), schemas);
  return { visible, schemas };
}

/** Problems between the visible FAQ and its FAQPage JSON-LD; [] when consistent. */
export function faqProblems(html) {
  const { visible, schemas } = extractFaq(html);
  const problems = [];
  if (schemas.length > 1) problems.push(`${schemas.length} FAQPage objects (max 1)`);
  if (schemas.length === 1) {
    const entities = Array.isArray(schemas[0].mainEntity) ? schemas[0].mainEntity : [];
    if (!entities.length) problems.push("FAQPage without questions");
    if (entities.length !== visible.length) {
      problems.push(`FAQPage has ${entities.length} questions, page shows ${visible.length}`);
    }
    entities.forEach((q, i) => {
      const shown = visible[i];
      if (!shown) return;
      if (norm(q?.name) !== shown.question) problems.push(`question ${i + 1} differs: "${norm(q?.name)}" vs "${shown.question}"`);
      if (norm(q?.acceptedAnswer?.text) !== shown.answer) problems.push(`answer ${i + 1} differs or is not in the HTML`);
    });
  } else if (visible.length) {
    problems.push("visible FAQ without FAQPage");
  }
  if (visible.some((v) => !v.question || !v.answer)) problems.push("empty question or answer in the HTML");
  return problems;
}
