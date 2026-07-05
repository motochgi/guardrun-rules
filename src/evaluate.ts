import type { Rule } from "./rules.ts";

export interface Sample {
  id: string;
  output: string;
}

export interface Finding {
  id: string;
  rule: string;
  severity: string;
  message: string;
}

export function loadSamples(text: string): Sample[] {
  const samples: Sample[] = [];
  const lines = text.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line === "") continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new Error(`samples line ${index + 1}: not valid JSON`);
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error(`samples line ${index + 1}: expected an object`);
    }
    const record = parsed as Record<string, unknown>;
    if (typeof record.output !== "string") {
      throw new Error(`samples line ${index + 1}: "output" must be a string`);
    }
    const id = typeof record.id === "string" ? record.id : `sample-${samples.length + 1}`;
    samples.push({ id, output: record.output });
  }
  return samples;
}

export function evaluateSample(sample: Sample, rules: Rule[]): Finding[] {
  const findings: Finding[] = [];
  for (const rule of rules) {
    let triggered = false;
    if (rule.kind === "regex") {
      triggered = new RegExp(rule.pattern ?? "", rule.flags).test(sample.output);
    } else if (rule.kind === "forbidden") {
      triggered = sample.output.includes(rule.pattern ?? "");
    } else if (rule.kind === "max_length") {
      triggered = sample.output.length > (rule.limit ?? 0);
    } else {
      triggered = sample.output.length < (rule.limit ?? 0);
    }
    if (triggered) {
      findings.push({
        id: sample.id,
        rule: rule.name,
        severity: rule.severity,
        message: rule.message,
      });
    }
  }
  return findings;
}

export function evaluateAll(samples: Sample[], rules: Rule[]): Finding[] {
  const findings: Finding[] = [];
  for (const sample of samples) {
    for (const finding of evaluateSample(sample, rules)) findings.push(finding);
  }
  return findings;
}

export function hasBlocking(findings: Finding[], failOn: "warn" | "error"): boolean {
  return findings.some((finding) => finding.severity === "error" || failOn === "warn");
}
