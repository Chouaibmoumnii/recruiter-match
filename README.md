# Recruiter Match

Paste a job description and see how Chouaib Moumni fits the role: a match score, the three projects to look at first with the evidence behind them, and the gaps — stated plainly.

**Live:** https://chouaibmoumnii.github.io/recruiter-match/ — paste a job description, see how I fit, with evidence.

[![Recruiter Match: paste an offer, get a score, the projects to look at first with evidence, and a grounded Q&A](docs/demo.gif)](https://chouaibmoumnii.github.io/recruiter-match/)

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
| Web | React 19, Vite, TypeScript, GitHub Pages — light and dark, mobile first, no axe-core violation (WCAG 2.1 AA) |
| API | Cloudflare Workers, TypeScript, streaming NDJSON progress |
| AI | Gemini 3.5 Flash-Lite (structured JSON output) behind a small provider interface, one retry on overload |
| Quality | Vitest (43 tests, plus a manual live check against the real model), strict TypeScript, GitHub Actions |
| Safety | Origin allow-list, per-visitor and global rate limits, input size limits, secrets only in the Worker |

## Evaluation

15 job offers plus two adversarial texts, run against the real model: see [eval/RESULTS.md](eval/RESULTS.md) for the latest results and what they changed.

## Run the tests

```bash
cd worker && npm ci && npm test
cd ../web && npm ci && npm test
```

## Try the page locally

```bash
cd worker && npm ci && cd ../web && npm ci && npm run dev:mock
```

`dev:mock` runs the real matching code in the browser with a keyword stand-in for the AI, so no key is needed. It is never part of the published build (CI checks this).
