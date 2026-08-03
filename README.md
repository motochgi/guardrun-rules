# guardrun-rules

A small evaluator for output guardrails. Samples are JSON Lines records with an
`id` and an `output` string; rules live in an INI-style file so reviewers can
diff them like configuration. The runner reports every rule a sample trips and
exits non-zero when a blocking violation is present.

## Motivation

Regex scanners and length caps are the cheapest guardrails available, and they
are also the easiest to get subtly wrong. Keeping the rules in a text file and
the evaluator in one process makes it possible to replay a fixed sample set
after every rule edit.

## Behaviour

- `regex` rules fire when the pattern matches anywhere in the output.
- `forbidden` rules fire on a plain substring match, no escaping involved.
- `max_length` and `min_length` compare against `output.length` in UTF-16 units.
- `severity=warn` findings are reported but only block under `--fail-on warn`.
- Unknown keys, missing kinds and malformed limits abort with exit code 2.
- Blank lines and lines starting with `#` or `;` are ignored.

## Usage

```sh
node --experimental-strip-types src/cli.ts samples.jsonl --rules rules.ini
```

```ini
[no_headings]
kind=regex
pattern=^#
flags=m
severity=warn

[tight_budget]
kind=max_length
limit=280
message=answer exceeds 280 characters
```

```text
checked 2 sample(s), 1 violation(s)
warn s2 no_headings: regex guardrail "no_headings" triggered
```

## Known limitations

Rules are evaluated one sample at a time and patterns are compiled per sample,
which is fine for review-sized corpora and not intended for streaming traffic.
There is no rule inheritance and no include mechanism.

## Tests

```sh
node --test --experimental-strip-types tests/
```
