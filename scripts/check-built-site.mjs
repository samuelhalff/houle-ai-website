#!/usr/bin/env node
/**
 * Blocking crawl of the built site (A11). Starts the standalone server
 * (.next/standalone/server.js, after `npm run standalone:prepare`) unless
 * --base is given, then checks:
 *
 * - every sitemap URL answers 200 directly (no redirect), with a canonical
 *   pointing at itself and hreflang alternates that answer 200 and point back;
 * - every internal link found on those pages answers 200 directly (no 3xx,
 *   no 404) and stays in the page's language (language switchers excepted);
 * - structured data parses, logos and images it declares exist, and a PNG
 *   logo has the width/height it declares;
 * - the visible FAQ equals its FAQPage JSON-LD, at most one per page
 * - no aggregateRating or review in any JSON-LD (no rating default)
 *   (scripts/lib/faq-html.mjs);
 * - the products hub (main content), the header navigation and the footer
 *   each list every catalogue entry (src/lib/catalogue.ts,
 *   scripts/lib/catalogue-links.mjs).
 *
 * Usage (TypeScript catalogue, hence the loader):
 *   npm run -s standalone:prepare
 *   node --import ./scripts/ts-test-register.mjs scripts/check-built-site.mjs [--base http://127.0.0.1:5219] [--port 5219]
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractJsonLd, faqProblems } from "./lib/faq-html.mjs";
import { missingCatalogueLinks, pageRegions } from "./lib/catalogue-links.mjs";
import { CATALOGUE, PRODUCTS } from "../src/lib/catalogue.ts";
import { CHAT_WEBSITE, formatChf } from "../src/data/commercial-facts.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_ORIGIN = "https://houle.ai";
const LOCALES = ["fr", "en", "de", "es", "pt"];
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};

const problems = [];
const problem = (where, what) => problems.push(`${where}: ${what}`);

let base = arg("--base", "");
let server = null;

async function startServer() {
  const port = Number(arg("--port", process.env.CHECK_SITE_PORT || 5219));
  const entry = path.join(ROOT, ".next/standalone/server.js");
  server = spawn(process.execPath, [entry], {
    cwd: path.dirname(entry),
    env: { ...process.env, PORT: String(port), HOSTNAME: "127.0.0.1", NODE_ENV: "production" },
    stdio: ["ignore", "ignore", "inherit"],
  });
  base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`server exited with ${server.exitCode}`);
    try {
      await fetch(`${base}/robots.txt`, { redirect: "manual" });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error("server did not start within 90 s");
}

const toLocal = (url) => url.replace(/^https?:\/\/(www\.)?houle\.ai/, base);
const toPublic = (url) => url.replace(base, PUBLIC_ORIGIN);

async function get(url) {
  const res = await fetch(toLocal(url), {
    redirect: "manual",
    headers: { "accept-language": "fr", "user-agent": "houle-site-check" },
    signal: AbortSignal.timeout(60_000),
  });
  const type = res.headers.get("content-type") || "";
  const body = /text|json|xml/.test(type) ? await res.text() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, location: res.headers.get("location"), type, body };
}

async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (queue.length) await fn(queue.shift());
    }),
  );
}

const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag);
  return m ? (m[2] ?? m[3]).replace(/&amp;/g, "&") : null;
};

function localeOf(pathname) {
  const m = /^\/(fr|en|de|es|pt)(?:\/|$)/.exec(pathname);
  return m ? m[1] : null;
}

/** Internal page links of an HTML document: [{ href, tag }]. */
function links(html) {
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const href = attr(m[0], "href");
    if (!href) continue;
    if (/^(mailto:|tel:|javascript:|#)/i.test(href)) continue;
    let url;
    try {
      url = new URL(href, PUBLIC_ORIGIN);
    } catch {
      continue;
    }
    if (!/^(www\.)?houle\.ai$/.test(url.hostname)) continue;
    out.push({ path: url.pathname + url.search, tag: m[0] });
  }
  return out;
}

function walkJson(node, visit) {
  if (Array.isArray(node)) return node.forEach((n) => walkJson(n, visit));
  if (!node || typeof node !== "object") return;
  visit(node);
  for (const value of Object.values(node)) walkJson(value, visit);
}

const pngSize = (buf) =>
  Buffer.isBuffer(buf) && buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47
    ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
    : null;

async function main() {
  if (!base) await startServer();

  const sitemap = await get(`${PUBLIC_ORIGIN}/sitemap.xml`);
  if (sitemap.status !== 200) throw new Error(`sitemap.xml answered ${sitemap.status}`);
  const urls = [...String(sitemap.body).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
  if (urls.length < 50) throw new Error(`sitemap lists only ${urls.length} URLs`);
  const inSitemap = new Set(urls);

  const pages = new Map(); // public url -> { alternates: Map<hreflang, url> }
  const linkTargets = new Map(); // path -> first page that links it
  const assets = new Map(); // public url -> { where, width?, height? }

  await pool(urls, 6, async (url) => {
    const res = await get(url);
    if (res.status !== 200) {
      problem(url, `sitemap URL answered ${res.status}${res.location ? ` -> ${res.location}` : ""}`);
      return;
    }
    const html = String(res.body);
    const own = new URL(url).pathname;
    const pageLocale = localeOf(own);

    const canonicalTag = /<link\b[^>]*rel=["']canonical["'][^>]*>/i.exec(html)?.[0];
    const canonical = canonicalTag && attr(canonicalTag, "href");
    if (!canonical) problem(url, "no canonical");
    else if (canonical !== url) problem(url, `canonical points elsewhere: ${canonical}`);

    const alternates = new Map();
    for (const m of html.matchAll(/<link\b[^>]*rel=["']alternate["'][^>]*>/gi)) {
      const lang = attr(m[0], "hreflang");
      const href = attr(m[0], "href");
      if (lang && href) alternates.set(lang, href);
    }
    if (pageLocale && alternates.size && ![...alternates.values()].includes(url)) {
      problem(url, "hreflang alternates do not include the page itself");
    }
    pages.set(url, { alternates, locale: pageLocale });

    for (const { path: p, tag } of links(html)) {
      if (!linkTargets.has(p)) linkTargets.set(p, url);
      const target = localeOf(p);
      const switcher = attr(tag, "hreflang") || attr(tag, "lang") || attr(tag, "data-lang-switch") !== null;
      if (pageLocale && target && target !== pageLocale && !switcher) {
        problem(url, `link leaves the page language: ${p}`);
      }
    }

    for (const data of extractJsonLd(html)) {
      if (data && data["@invalid"]) {
        problem(url, "invalid JSON-LD");
        continue;
      }
      walkJson(data, (node) => {
        // No verified reviews exist: a rating in JSON-LD would be invented.
        if (node.aggregateRating || node.review) problem(url, "rating or review in JSON-LD");
        for (const key of ["logo", "image"]) {
          const value = node[key];
          const list = Array.isArray(value) ? value : [value];
          for (const item of list) {
            const u = typeof item === "string" ? item : item && typeof item === "object" ? item.url : null;
            if (typeof u !== "string" || !/^https:\/\/houle\.ai\//.test(u)) continue;
            const entry = assets.get(u) || { where: url };
            if (item && typeof item === "object" && item.width && item.height) {
              entry.width = Number(item.width);
              entry.height = Number(item.height);
            }
            assets.set(u, entry);
          }
        }
      });
    }

    for (const p of faqProblems(html)) problem(url, `FAQ: ${p}`);

    // Hubs and menus generated from the catalogue, each region on its own
    // (a footer link never hides a product missing from the hub or the menu).
    if (pageLocale && own === `/${pageLocale}/products/`) {
      for (const m of missingCatalogueLinks(html, pageLocale, PRODUCTS, ["main"])) {
        problem(url, `products hub (main content) misses ${m.path}`);
      }
      const main = pageRegions(html).main.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
      const prices = [...main.matchAll(/<p\b[^>]*\bdata-product-price(?:="[^"]*"|(?=\s|>))[^>]*>([\s\S]*?)<\/p>/gi)].map(m => m[1]);
      // Only the published website price is shown per card; the quote basis is stated once above the list.
      if (prices.length !== 1) problem(url, "products comparison must show exactly one published price");
      const essential = CHAT_WEBSITE.tiers[0];
      if (!prices.some(price => [essential.setupChf, essential.monthlyChf, essential.alternative.monthlyChf].every(amount => price.includes(formatChf(amount))))) {
        problem(url, "products comparison missing the current Essential price alternatives");
      }
      if (prices.some(price => !price.trim() || price.includes("Offer.ChatPrice") || price.includes("{chat."))) {
        problem(url, "products comparison has empty or untranslated price");
      }
    }
    if (pageLocale && own === `/${pageLocale}/`) {
      for (const m of missingCatalogueLinks(html, pageLocale, CATALOGUE, ["navigation", "footer"])) {
        problem(url, `${m.region} misses ${m.path}`);
      }
    }
  });

  // Reciprocal alternates between sitemap pages.
  for (const [url, { alternates }] of pages) {
    for (const [lang, href] of alternates) {
      if (lang === "x-default") continue;
      const other = pages.get(href);
      if (!other) {
        if (!inSitemap.has(href)) linkTargets.set(new URL(href).pathname, `${url} (hreflang ${lang})`);
        continue;
      }
      if (![...other.alternates.values()].includes(url)) problem(url, `hreflang ${lang} -> ${href} does not point back`);
    }
  }

  // Every internal link answers 200 directly.
  const toCheck = [...linkTargets.entries()].filter(([p]) => !inSitemap.has(`${PUBLIC_ORIGIN}${p}`));
  await pool(toCheck, 8, async ([p, from]) => {
    const res = await get(`${PUBLIC_ORIGIN}${p}`);
    if (res.status !== 200) {
      problem(from, `internal link ${p} answered ${res.status}${res.location ? ` -> ${toPublic(res.location)}` : ""}`);
    }
  });

  // Declared logos and images exist, with their declared size.
  await pool([...assets.entries()], 6, async ([u, info]) => {
    const res = await get(u);
    if (res.status !== 200) {
      problem(info.where, `structured-data asset ${u} answered ${res.status}`);
      return;
    }
    const size = pngSize(res.body);
    if (size && info.width && (size.width !== info.width || size.height !== info.height)) {
      problem(info.where, `${u} is ${size.width}x${size.height}, declared ${info.width}x${info.height}`);
    }
  });

  const checked = urls.length + toCheck.length + assets.size;
  if (problems.length) {
    const unique = [...new Set(problems)];
    console.error(`check-built-site: ${unique.length} problem(s) over ${checked} URLs`);
    for (const line of unique.slice(0, 300)) console.error(` - ${line}`);
    if (unique.length > 300) console.error(` ... and ${unique.length - 300} more`);
    process.exitCode = 1;
  } else {
    console.log(`check-built-site: OK (${urls.length} sitemap URLs, ${toCheck.length} other links, ${assets.size} assets)`);
  }
}

main()
  .catch((error) => {
    console.error(`check-built-site: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => {
    if (server) server.kill();
  });
