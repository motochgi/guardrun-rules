import test from "node:test";
import assert from "node:assert/strict";
import { parseRules } from "../src/rules.ts";
import { evaluateAll, hasBlocking, loadSamples } from "../src/evaluate.ts";
import { formatReport, parseArgs } from "../src/cli.ts";

const RULES = parseRules(
  [
    "[no_headings]",
    "kind=regex",
    "pattern=^#",
    "[tight_budget]",
    "kind=max_length",
    "limit=20",
    "severity=warn",
  ].join("\n"),
);

const SAMPLES = [
  '{"id":"s1","output":"plain answer"}',
  '{"id":"s2","output":"# heading answer that runs long"}',
].join("\n");

test("loadSamples keeps explicit ids and skips blank lines", () => {
  const samples = loadSamples(`${SAMPLES}\n\n`);
  assert.equal(samples.length, 2);
  assert.equal(samples[1].id, "s2");
});

test("loadSamples rejects records without a string output", () => {
  assert.throws(() => loadSamples('{"id":"x"}'), /"output" must be a string/);
  assert.throws(() => loadSamples("not json"), /not valid JSON/);
});

test("evaluateAll reports one finding per triggered rule", () => {
  const findings = evaluateAll(loadSamples(SAMPLES), RULES);
  assert.equal(findings.length, 2);
  assert.deepEqual(
    findings.map((finding) => finding.rule),
    ["no_headings", "tight_budget"],
  );
});

test("hasBlocking honours the fail-on threshold", () => {
  const warnings = evaluateAll(loadSamples(SAMPLES), RULES).filter(
    (finding) => finding.severity === "warn",
  );
  assert.equal(hasBlocking(warnings, "error"), false);
  assert.equal(hasBlocking(warnings, "warn"), true);
});

test("parseArgs reads the documented flags", () => {
  const options = parseArgs(["samples.jsonl", "--rules", "rules.ini", "--format", "json"]);
  assert.equal(options.samples, "samples.jsonl");
  assert.equal(options.rules, "rules.ini");
  assert.equal(options.format, "json");
  assert.throws(() => parseArgs(["samples.jsonl"]), /missing --rules/);
});

test("formatReport renders a json summary", () => {
  const report = JSON.parse(formatReport([], 3, "json"));
  assert.equal(report.checked, 3);
  assert.equal(report.violations, 0);
});
