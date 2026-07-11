#!/usr/bin/env node
import { readFileSync } from "node:fs";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { parseRules, RuleParseError } from "./rules.ts";
import { evaluateAll, hasBlocking, loadSamples, type Finding } from "./evaluate.ts";

export interface Options {
  samples: string;
  rules: string;
  format: "text" | "json";
  failOn: "warn" | "error";
}

const USAGE =
  "usage: guardrun <samples.jsonl> --rules <rules.ini> [--format text|json] [--fail-on warn|error]";

export function parseArgs(argv: string[]): Options {
  const options: Options = { samples: "", rules: "", format: "text", failOn: "error" };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--rules") {
      options.rules = argv[index + 1] ?? "";
      index += 1;
    } else if (arg === "--format") {
      const value = argv[index + 1];
      if (value !== "text" && value !== "json") throw new Error("--format expects text or json");
      options.format = value;
      index += 1;
    } else if (arg === "--fail-on") {
      const value = argv[index + 1];
      if (value !== "warn" && value !== "error") throw new Error("--fail-on expects warn or error");
      options.failOn = value;
      index += 1;
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown option ${arg}`);
    } else if (options.samples === "") {
      options.samples = arg;
    } else {
      throw new Error(`unexpected argument ${arg}`);
    }
  }

  if (options.samples === "") throw new Error("missing samples file");
  if (options.rules === "") throw new Error("missing --rules file");
  return options;
}

export function formatReport(
  findings: Finding[],
  checked: number,
  format: "text" | "json",
): string {
  if (format === "json") {
    return JSON.stringify({ checked, violations: findings.length, findings }, null, 2);
  }
  const lines = [`checked ${checked} sample(s), ${findings.length} violation(s)`];
  for (const finding of findings) {
    lines.push(`${finding.severity} ${finding.id} ${finding.rule}: ${finding.message}`);
  }
  return lines.join("\n");
}

export function main(argv: string[]): number {
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error((error as Error).message);
    console.error(USAGE);
    return 2;
  }

  try {
    const rules = parseRules(readFileSync(options.rules, "utf8"));
    const samples = loadSamples(readFileSync(options.samples, "utf8"));
    const findings = evaluateAll(samples, rules);
    console.log(formatReport(findings, samples.length, options.format));
    return hasBlocking(findings, options.failOn) ? 1 : 0;
  } catch (error) {
    const detail =
      error instanceof RuleParseError
        ? `rules ${error.message}`
        : (error as Error).message;
    console.error(detail);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
