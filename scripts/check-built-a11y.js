#!/usr/bin/env node
// Checks the HTML served by a production build (pages are rendered per request
// because of the CSP nonce, so they are fetched from a running server):
// - exactly one <main> per page
// - no empty headings
// - every visible <input>/<select>/<textarea> has an accessible name
// - every horizontally scrollable wrapper (overflow-x-auto) is focusable
// - the AI-consulting hero preloads no image without a media query
// Usage: node scripts/check-built-a11y.js http://127.0.0.1:3000 [maxPages]
//        node scripts/check-built-a11y.js <dir-with-html-files>
// The URL form reads /sitemap.xml and checks every listed page (exit 1 on failure).
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");

function walk(d, out = []) {
  if (!fs.existsSync(d)) return out;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const full = path.join(d, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.name.endsWith(".html")) out.push(full);
  }
  return out;
}

const stripTags = (s) => s.replace(/<[^>]*>/g, "").replace(/&nbsp;|\s+/g, " ").trim();
const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag);
  return m ? m[1] : null;
};

function checkHtml(html) {
  const problems = [];
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<template[\s\S]*?<\/template>/gi, "");

  const mains = body.match(/<main[\s>]/gi) || [];
  if (mains.length !== 1) problems.push(`${mains.length} <main> landmarks`);

  for (const m of body.matchAll(/<(h[1-6])\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
    if (/aria-label="[^"]+"/.test(m[2])) continue;
    const text = stripTags(m[3]);
    const imgAlt = /<img[^>]*alt="[^"]+"/i.test(m[3]);
    if (!text && !imgAlt) problems.push(`empty <${m[1]}>`);
  }

  const labelled = new Set([...body.matchAll(/<label\b[^>]*\sfor="([^"]+)"/gi)].map((m) => m[1]));
  for (const m of body.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const tag = m[0];
    const type = (attr(tag, "type") || "").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    if (attr(tag, "aria-hidden") === "true" || /\shidden[\s>=]/.test(tag)) continue;
    if (attr(tag, "aria-label") || attr(tag, "aria-labelledby") || attr(tag, "title")) continue;
    const id = attr(tag, "id");
    if (id && labelled.has(id)) continue;
    // Implicitly labelled: inside an open <label> element.
    const before = body.slice(0, m.index);
    if (before.lastIndexOf("<label") > before.lastIndexOf("</label>")) continue;
    problems.push(`unnamed ${tag.slice(0, 80)}`);
  }

  for (const m of body.matchAll(/<(div|pre|section)\b([^>]*class="[^"]*\boverflow-x-auto\b[^"]*"[^>]*)>/gi)) {
    if (!/\stabindex="0"/.test(m[2]) && !/\bsr-only\b/.test(m[2])) {
      // Focusable children make the region keyboard-scrollable too.
      const rest = body.slice(m.index + m[0].length, m.index + m[0].length + 4000);
      if (!/<(a|button)\b/i.test(rest.slice(0, rest.indexOf(`</${m[1]}>`)))) {
        problems.push(`scroll region without tabindex: <${m[1]}${m[2].slice(0, 80)}>`);
      }
    }
  }
  // aria-describedby / aria-labelledby must name ids present in the page (after2 scorings, 25.12.2026).
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of body.matchAll(/aria-(describedby|labelledby)="([^"]*)"/g)) {
    for (const ref of m[2].split(/\s+/).filter(Boolean)) if (!ids.has(ref)) problems.push(`aria-${m[1]} points to missing id "${ref}"`);
  }
  // One interactive element per action: no <button> inside a link.
  for (const m of body.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
    if (/<button\b/i.test(m[1])) problems.push(`<button> nested in a link: ${m[0].slice(0, 100)}`);
  }
  return problems;
}

function checkHeroPreload(html) {
  const problems = [];
  for (const m of html.matchAll(/<link\b[^>]*rel="preload"[^>]*as="image"[^>]*>/gi)) {
    if (/hero/.test(m[0]) && !/\smedia="/.test(m[0])) problems.push(`unscoped hero preload: ${m[0].slice(0, 120)}`);
  }
  return problems;
}

function report(name, html) {
  if (!/<html/i.test(html)) return 0;
  const problems = checkHtml(html);
  if (/services\/(ai|microsoft)-consulting\/?$|services[\\/](ai|microsoft)-consulting\.html$/.test(name)) problems.push(...checkHeroPreload(html));
  if (!problems.length) return 0;
  console.error(`✗ ${name}`);
  for (const p of [...new Set(problems)].slice(0, 10)) console.error(`    ${p}`);
  return 1;
}

async function main() {
  const target = process.argv[2] || path.join(ROOT, ".next/server/app");
  let failures = 0;
  let count = 0;
  if (/^https?:\/\//.test(target)) {
    const base = target.replace(/\/$/, "");
    const max = Number(process.argv[3]) || Infinity;
    const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((m) => new URL(m[1]).pathname)
      .slice(0, max);
    const queue = [...paths];
    const worker = async () => {
      while (queue.length) {
        const p = queue.shift();
        const res = await fetch(`${base}${p}`, { headers: { cookie: "cookieConsent=accepted" } });
        count += 1;
        if (!res.ok) {
          // A sitemap page that cannot be fetched is a failure, never skipped.
          console.error(`✗ ${p}: HTTP ${res.status}`);
          failures += 1;
          continue;
        }
        failures += report(p, await res.text());
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
  } else {
    for (const f of walk(target)) {
      count += 1;
      failures += report(path.relative(target, f), fs.readFileSync(f, "utf8"));
    }
  }
  if (count === 0) {
    console.error(`check-built-a11y: no page checked under ${target}`);
    process.exit(1);
  }
  console.log(`check-built-a11y: ${count} pages, ${failures} with problems`);
  process.exit(failures ? 1 : 0);
}

if (require.main === module) main();
module.exports = { checkHtml, checkHeroPreload };
