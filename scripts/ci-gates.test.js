#!/usr/bin/env node
/**
 * Guard: the deploy workflow runs the built-site gates, blocking, against one
 * standalone server: the crawler (check:site) and the accessibility checker
 * (check:built-a11y) on the same base URL, after the build and before the
 * artifact. docs/deploy-ci.md lists them.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const workflow = fs.readFileSync(path.join(ROOT, ".github/workflows/build-and-deploy.yml"), "utf8");

/** Step blocks: "- name: …" up to the next step. */
const steps = workflow.split(/\n(?=\s+- name: )/);
const step = (re) => steps.find((s) => re.test(s)) || "";

test("crawler and accessibility checker share one standalone server and block", () => {
  const s = step(/check:built-a11y/);
  assert.ok(s, "check:built-a11y is not run by the workflow");
  assert.doesNotMatch(s, /continue-on-error|if: /, "the step must be blocking on every run");
  assert.match(s, /node server\.js/, "starts the standalone server");
  const base = /CHECK_BASE: (\S+)/.exec(s);
  assert.ok(base, "one base URL for both checks");
  assert.match(s, /check:site -- --base "\$CHECK_BASE"/);
  assert.match(s, /check:built-a11y -- "\$CHECK_BASE"/);
  assert.match(s, /trap 'kill/, "the server is stopped");
});

test("built-site gates run after the build and before the artifact", () => {
  const order = ["- name: Build", "check:built-a11y", "- name: Prepare artifact"].map((m) => workflow.indexOf(m));
  assert.ok(order.every((i) => i > 0), order.join(","));
  assert.ok(order[0] < order[1] && order[1] < order[2], order.join(","));
});

test("docs/deploy-ci.md lists the houle.ai gates", () => {
  const doc = fs.readFileSync(path.join(ROOT, "docs/deploy-ci.md"), "utf8");
  for (const gate of ["test:unit", "test:ui-guards", "check:site", "check:built-a11y"]) {
    assert.match(doc, new RegExp(gate.replace(/[:]/g, "\\:")), `docs/deploy-ci.md misses ${gate}`);
  }
});
