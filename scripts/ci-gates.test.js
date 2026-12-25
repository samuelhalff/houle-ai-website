#!/usr/bin/env node
/**
 * Guard: the deploy workflow runs, blocking, the full `npm test` suite before
 * the build, then the crawler (check:site) and the accessibility checker
 * (check:built-a11y) against one standalone server, before the artifact.
 * Only executable `run:` lines count: a commented-out command, `|| true`,
 * `set +e`, `continue-on-error` or a step condition makes it fail.
 * docs/deploy-ci.md lists the gates.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const WORKFLOW = fs.readFileSync(path.join(ROOT, ".github/workflows/build-and-deploy.yml"), "utf8");

/**
 * Steps of the workflow: name, step keys and the executable lines of `run`
 * (block scalar or inline; comments and blank lines dropped).
 */
function parseSteps(yaml) {
  const lines = yaml.split("\n");
  const steps = [];
  let step = null;
  let stepIndent = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const start = /^(\s*)- name: (.+)$/.exec(line);
    if (start) {
      step = { name: start[2].trim(), keys: {}, run: [], index: steps.length };
      stepIndent = start[1].length + 2;
      steps.push(step);
      continue;
    }
    if (!step) continue;
    const key = /^(\s*)([a-z-]+):\s*(.*)$/.exec(line);
    if (key && key[1].length === stepIndent) {
      step.keys[key[2]] = key[3];
      if (key[2] === "run") {
        if (/^[|>]/.test(key[3])) {
          // Block scalar: following lines indented deeper than the key.
          for (i++; i < lines.length; i++) {
            const body = lines[i];
            if (body.trim() && body.search(/\S/) <= stepIndent) {
              i--;
              break;
            }
            step.run.push(body.trim());
          }
        } else {
          step.run.push(key[3].trim());
        }
        step.run = step.run.filter((l) => l && !l.startsWith("#"));
      }
    } else if (line.trim() && line.search(/\S/) < stepIndent && !line.trim().startsWith("#")) {
      step = null;
    }
  }
  return steps;
}

const BYPASS = /\|\||;\s*(true|:)\b|\bset\s+\+e\b|&\s*$/;

/** Problems with the gate command `command` in the workflow text. */
function gateProblems(yaml, command) {
  const steps = parseSteps(yaml);
  const step = steps.find((s) => s.run.some((l) => l === command || l.startsWith(`${command} `)));
  if (!step) return [`"${command}" is not an executable run line`];
  const problems = [];
  if ("continue-on-error" in step.keys) problems.push(`${step.name}: continue-on-error`);
  if ("if" in step.keys) problems.push(`${step.name}: conditional step`);
  if ("shell" in step.keys) problems.push(`${step.name}: custom shell (default bash -eo pipefail required)`);
  for (const line of step.run) {
    if (/\bset\s+\+e\b/.test(line)) problems.push(`${step.name}: set +e`);
    if ((line === command || line.startsWith(`${command} `)) && BYPASS.test(line)) {
      problems.push(`${step.name}: failure of "${command}" is ignored (${line})`);
    }
  }
  return problems;
}

const stepIndex = (yaml, re) => parseSteps(yaml).find((s) => s.run.some((l) => re.test(l)))?.index ?? -1;

const TESTS = "npm test";
const SITE = 'npm run -s check:site -- --base "$CHECK_BASE"';
const A11Y = 'npm run -s check:built-a11y -- "$CHECK_BASE"';

test("the full npm test suite runs, blocking, before the build", () => {
  assert.deepEqual(gateProblems(WORKFLOW, TESTS), []);
  const build = parseSteps(WORKFLOW).find((s) => s.name === "Build");
  assert.ok(build && stepIndex(WORKFLOW, /^npm test$/) < build.index);
});

test("crawler and accessibility checker run, blocking, on one standalone server", () => {
  assert.deepEqual(gateProblems(WORKFLOW, SITE), []);
  assert.deepEqual(gateProblems(WORKFLOW, A11Y), []);
  const step = parseSteps(WORKFLOW).find((s) => s.run.includes(A11Y));
  assert.ok(step.run.includes(SITE), "same step, same base URL");
  assert.match(WORKFLOW, /CHECK_BASE: http:\/\/127\.0\.0\.1:\d+/);
  assert.ok(step.run.some((l) => /node server\.js/.test(l)), "starts the standalone server");
  assert.ok(step.run.some((l) => /^trap 'kill/.test(l)), "the server is stopped");
});

test("built-site gates run after the build and before the artifact", () => {
  const steps = parseSteps(WORKFLOW);
  const build = steps.find((s) => s.name === "Build").index;
  const artifact = steps.find((s) => s.name === "Prepare artifact").index;
  const gates = stepIndex(WORKFLOW, /check:built-a11y/);
  assert.ok(build < gates && gates < artifact, `${build} < ${gates} < ${artifact}`);
});

test("the guard rejects disabled or ignored gates", () => {
  const mutations = {
    "commented out": WORKFLOW.replace(A11Y, `# ${A11Y}`),
    "|| true": WORKFLOW.replace(A11Y, `${A11Y} || true`),
    "; true": WORKFLOW.replace(SITE, `${SITE}; true`),
    "set +e": WORKFLOW.replace(SITE, `set +e\n          ${SITE}`),
    "tests skipped": WORKFLOW.replace(/run: npm test\n/, "run: echo npm test\n"),
    "tests ignored": WORKFLOW.replace(/run: npm test\n/, "run: npm test || true\n"),
  };
  for (const [label, yaml] of Object.entries(mutations)) {
    assert.notEqual(yaml, WORKFLOW, `${label}: mutation applied`);
    const problems = [TESTS, SITE, A11Y].flatMap((c) => gateProblems(yaml, c));
    assert.ok(problems.length > 0, `${label} not detected`);
  }
  const conditional = WORKFLOW.replace(
    "- name: Tests (blocking)\n",
    "- name: Tests (blocking)\n        if: github.event_name == 'pull_request'\n",
  );
  assert.ok(gateProblems(conditional, TESTS).length > 0, "conditional step not detected");
});

test("docs/deploy-ci.md lists the houle.ai gates", () => {
  const doc = fs.readFileSync(path.join(ROOT, "docs/deploy-ci.md"), "utf8");
  for (const gate of ["npm test", "check:site", "check:built-a11y"]) {
    assert.ok(doc.includes(gate), `docs/deploy-ci.md misses ${gate}`);
  }
});
