#!/usr/bin/env node
/**
 * Writes the "Published prices" section of public/llms.txt from the
 * commercial-facts registry (src/data/commercial-facts.ts) and the English
 * chat-website copy, so llms.txt never states a price the page does not.
 *
 *   node scripts/generate-llms-txt.js          rewrite the section
 *   node scripts/generate-llms-txt.js --check  exit 1 if it is out of date
 *
 * Guarded by scripts/commercial-facts.test.js.
 */
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const LLMS = path.join(ROOT, "public", "llms.txt");
const START = "## Published prices";

function loadFacts() {
  const { loadTs } = require("./lib/loadTs");
  return loadTs(path.join(ROOT, "src", "data", "commercial-facts.ts"));
}

function pricesSection() {
  const facts = loadFacts();
  const copy = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "translations", "en", "chat-website.json"), "utf8"));
  const get = (key) => key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), copy);
  const s = (key) => facts.fillCommercial(String(get(key) ?? ""));
  return [
    START,
    "",
    `[${s("Name")}](https://houle.ai/en${facts.CHAT_WEBSITE.path}/), prices revised ${facts.CHAT_WEBSITE.revised}:`,
    "",
    facts.chatPricingMarkdown(s),
    "",
    "AI consulting, AI agents, Swiss GPT and the Office add-ins have no published price: the scope and price are set per project.",
    "",
  ].join("\n");
}

/** llms.txt with the generated section in place (inserted before "## Company" if missing). */
function render(current) {
  const section = pricesSection();
  const start = current.indexOf(START);
  if (start === -1) {
    const company = current.indexOf("## Company");
    if (company === -1) throw new Error("public/llms.txt: no '## Company' heading to insert before");
    return current.slice(0, company) + section + "\n" + current.slice(company);
  }
  const next = current.indexOf("\n## ", start + START.length);
  return current.slice(0, start) + section + (next === -1 ? "" : "\n" + current.slice(next + 1));
}

module.exports = { pricesSection, render };

if (require.main === module) {
  const current = fs.readFileSync(LLMS, "utf8");
  const next = render(current);
  if (process.argv.includes("--check")) {
    if (next !== current) {
      console.error("public/llms.txt is out of date: run node scripts/generate-llms-txt.js");
      process.exit(1);
    }
    console.log("public/llms.txt: published prices up to date");
  } else {
    fs.writeFileSync(LLMS, next);
    console.log("public/llms.txt: published prices written");
  }
}
