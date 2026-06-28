export type RuleKind = "regex" | "max_length" | "min_length" | "forbidden";
export type Severity = "error" | "warn";

export interface Rule {
  name: string;
  kind: RuleKind;
  flags: string;
  severity: Severity;
  message: string;
  pattern?: string;
  limit?: number;
}

const KINDS: readonly string[] = ["regex", "max_length", "min_length", "forbidden"];

export class RuleParseError extends Error {
  line: number;

  constructor(line: number, detail: string) {
    super(`line ${line}: ${detail}`);
    this.name = "RuleParseError";
    this.line = line;
  }
}

function parseSeverity(value: string, line: number): Severity {
  if (value === "error" || value === "warn") return value;
  throw new RuleParseError(line, `unknown severity "${value}"`);
}

function assign(rule: Partial<Rule>, key: string, value: string, line: number): void {
  switch (key) {
    case "kind":
      if (!KINDS.includes(value)) throw new RuleParseError(line, `unknown kind "${value}"`);
      rule.kind = value as RuleKind;
      return;
    case "pattern":
      rule.pattern = value;
      return;
    case "flags":
      if (!/^[imsu]*$/.test(value)) throw new RuleParseError(line, "flags must be a subset of imsu");
      rule.flags = value;
      return;
    case "limit":
      if (!/^\d+$/.test(value)) throw new RuleParseError(line, "limit must be a non-negative integer");
      rule.limit = Number(value);
      return;
    case "severity":
      rule.severity = parseSeverity(value, line);
      return;
    case "message":
      rule.message = value;
      return;
    default:
      throw new RuleParseError(line, `unknown key "${key}"`);
  }
}

function finish(rule: Partial<Rule>, line: number): Rule {
  const name = rule.name ?? "";
  if (name.length === 0) throw new RuleParseError(line, "rule block needs a name");
  if (rule.kind === undefined) throw new RuleParseError(line, `rule "${name}" is missing kind`);
  if (rule.kind === "regex" || rule.kind === "forbidden") {
    if (!rule.pattern) throw new RuleParseError(line, `rule "${name}" is missing pattern`);
  } else if (rule.limit === undefined) {
    throw new RuleParseError(line, `rule "${name}" is missing limit`);
  }
  return {
    name,
    kind: rule.kind,
    flags: rule.flags ?? "",
    severity: rule.severity ?? "error",
    message: rule.message ?? `${rule.kind} guardrail "${name}" triggered`,
    pattern: rule.pattern,
    limit: rule.limit,
  };
}

export function parseRules(text: string): Rule[] {
  const rules: Rule[] = [];
  const lines = text.split(/\r?\n/);
  let current: Partial<Rule> | null = null;
  let startLine = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    const lineNo = index + 1;
    if (line === "" || line.startsWith("#") || line.startsWith(";")) continue;
    if (line.startsWith("[") && line.endsWith("]")) {
      if (current !== null) rules.push(finish(current, startLine));
      current = { name: line.slice(1, -1).trim(), flags: "", severity: "error" };
      startLine = lineNo;
      continue;
    }
    if (current === null) throw new RuleParseError(lineNo, "setting outside of a rule block");
    const eq = line.indexOf("=");
    if (eq < 0) throw new RuleParseError(lineNo, "expected key=value");
    assign(current, line.slice(0, eq).trim().toLowerCase(), line.slice(eq + 1).trim(), lineNo);
  }
  if (current !== null) rules.push(finish(current, startLine));
  return rules;
}
