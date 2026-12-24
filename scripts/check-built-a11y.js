#!/usr/bin/env node
// Checks the prerendered HTML in .next/server/app after `npm run build`:
// - exactly one <main> per page
// - no empty headings
// - every visible <input>/<select>/<textarea> has an accessible name
// - every horizontally scrollable wrapper (overflow-x-auto) is focusable
// - the AI-consulting hero preloads no image without a media query
// Usage: node scripts/check-built-a11y.js [dir]   (exit 1 on failure)
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const dir = process.argv[2] || path.join(ROOT, ".next/server/app");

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
  return problems;
}

function checkHeroPreload(html) {
  const problems = [];
  for (const m of html.matchAll(/<link\b[^>]*rel="preload"[^>]*as="image"[^>]*>/gi)) {
    if (/hero/.test(m[0]) && !/\smedia="/.test(m[0])) problems.push(`unscoped hero preload: ${m[0].slice(0, 120)}`);
  }
  return problems;
}

function main() {
  const files = walk(dir);
  if (files.length === 0) {
    console.error(`check-built-a11y: no HTML under ${dir} (run npm run build first)`);
    process.exit(1);
  }
  let failures = 0;
  for (const f of files) {
    const html = fs.readFileSync(f, "utf8");
    if (!/<html/i.test(html)) continue;
    const problems = checkHtml(html);
    if (/services[\\/](ai|microsoft)-consulting\.html$/.test(f)) problems.push(...checkHeroPreload(html));
    if (problems.length) {
      failures += 1;
      console.error(`✗ ${path.relative(dir, f)}`);
      for (const p of [...new Set(problems)].slice(0, 10)) console.error(`    ${p}`);
    }
  }
  console.log(`check-built-a11y: ${files.length} pages, ${failures} with problems`);
  process.exit(failures ? 1 : 0);
}

if (require.main === module) main();
module.exports = { checkHtml, checkHeroPreload };
