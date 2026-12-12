# Recruiter Match

Paste a job description and see how Chouaib Moumni fits the role: a match score, the three projects to look at first with the evidence behind them, and the gaps — stated plainly.

> Work in progress — the web page and live demo land this week.

## How it works

```mermaid
flowchart LR
  JD["Job description"] --> X["1 · LLM extracts requirements<br/>(JSON schema, fixed skill catalogue)"]
  X --> M["2 · Deterministic matching<br/>requirements × validated facts"]
  M --> S["Score · ranking · gaps<br/>(plain code, unit-tested)"]
  S --> W["3 · LLM writes the summary<br/>citing fact ids"]
  W --> V["4 · Citations checked in code<br/>unknown id → template text"]
```

- **The model never decides the score.** It only reads the offer and maps each requirement to tags from a fixed catalogue. Scoring and ranking are plain, tested code, so the same offer always gets the same result.
- **Every claim is grounded.** The write-up may only cite facts from [`knowledge/facts.json`](knowledge/facts.json) ([readable list](knowledge/FACTS.md)), each tagged with its evidence: *professional*, *built* or *listed*. A citation outside the facts given for that project is rejected and replaced by template text.
- **Honest gaps.** A requirement with no matching fact is reported as a gap rather than glossed over.
- **Visitor text is data.** Offers are wrapped and never followed as instructions, never stored, never logged.

## Stack

| | |
|---|---|
| API | Cloudflare Workers, TypeScript, streaming NDJSON progress |
| AI | Gemini (structured JSON output) behind a small provider interface |
| Quality | Vitest (34 tests), strict TypeScript, GitHub Actions |
| Safety | Origin allow-list, per-visitor and global rate limits, input size limits, secrets only in the Worker |

## Run the tests

```bash
cd worker && npm ci && npm test
```
