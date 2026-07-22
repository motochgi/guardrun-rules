import test from "node:test";
import assert from "node:assert/strict";
import { parseRules, RuleParseError } from "../src/rules.ts";

const SOURCE = [
  "# guardrails for the summariser",
  "[no_headings]",
  "kind=regex",
  "pattern=^#{1,6}",
  "flags=m",
  "severity=warn",
  "",
  "[short_answer]",
  "kind=max_length",
  "limit=280",
  "message=answer exceeds 280 characters",
  "[banned_phrase]",
  "kind=forbidden",
  "pattern=trust me",
].join("\n");

test("parses three rules and applies defaults", () => {
  const rules = parseRules(SOURCE);
  assert.equal(rules.length, 3);
  assert.equal(rules[0].name, "no_headings");
  assert.equal(rules[0].flags, "m");
  assert.equal(rules[0].severity, "warn");
  assert.equal(rules[2].severity, "error");
  assert.match(rules[2].message, /forbidden guardrail/);
});

test("rejects a block without a kind", () => {
  assert.throws(() => parseRules("[orphan]\nlimit=10"), RuleParseError);
});

test("rejects unknown keys, severities and limits", () => {
  assert.throws(() => parseRules("[a]\nkind=regex\npattern=x\ncolour=red"), /unknown key/);
  assert.throws(() => parseRules("[a]\nkind=max_length\nlimit=10\nseverity=loud"), /unknown severity/);
  assert.throws(() => parseRules("[a]\nkind=max_length\nlimit=ten"), /non-negative integer/);
});

test("rejects settings that appear before any block", () => {
  assert.throws(() => parseRules("kind=regex"), /outside of a rule block/);
});
