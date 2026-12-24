/**
 * Locale for a URL without a language prefix, from the Accept-Language
 * header (RFC 9110 §12.5.4): quality weights are honoured (highest first,
 * header order on ties), `q=0` excludes a language, region subtags fall back
 * to the primary language. French is the fallback, unless the visitor
 * excluded it, then the first site language not excluded.
 *
 * Dependency-free: used by middleware.ts (edge) and node tests.
 */
export function pickLocale(
  header: string | null | undefined,
  supported: readonly string[],
  fallback = "fr",
): string {
  const entries: { tag: string; q: number; order: number }[] = [];
  (header || "").split(",").forEach((part, order) => {
    const [rawTag, ...params] = part.trim().split(";");
    const tag = rawTag.trim().toLowerCase();
    if (!tag) return;
    let q = 1;
    for (const param of params) {
      const [key, value] = param.split("=").map((s) => s.trim());
      if (key.toLowerCase() !== "q") continue;
      q = /^(0(\.\d{0,3})?|1(\.0{0,3})?)$/.test(value ?? "") ? Number(value) : NaN;
    }
    if (Number.isNaN(q)) return; // malformed weight: ignore the entry
    entries.push({ tag, q, order });
  });

  const primary = (tag: string) => tag.split("-")[0];
  const excluded = new Set<string>();
  for (const entry of entries) {
    // "fr;q=0" excludes French; "fr-CH;q=0" alone does not exclude every French.
    if (entry.q === 0 && entry.tag !== "*" && !entry.tag.includes("-")) excluded.add(entry.tag);
  }

  const ranked = entries.filter((e) => e.q > 0).sort((a, b) => b.q - a.q || a.order - b.order);
  for (const { tag } of ranked) {
    if (tag === "*") break; // anything else is fine: fallback below
    const lang = primary(tag);
    if (supported.includes(lang) && !excluded.has(lang)) return lang;
  }
  if (!excluded.has(fallback)) return fallback;
  return supported.find((lang) => !excluded.has(lang)) ?? fallback;
}
