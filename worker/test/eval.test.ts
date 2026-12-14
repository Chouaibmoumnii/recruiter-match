/**
 * Evaluation on eval/offers.json with the real model. Skipped unless GEMINI_LIVE=1
 * (manual "Gemini live check" workflow, suite "eval"). Prints one JSON report line.
 */
import { describe, expect, it } from "vitest";
import data from "../../eval/offers.json";
import { knowledge } from "../src/knowledge";
import { GeminiProvider } from "../src/llm/gemini";
import { matchRequirements } from "../src/match";
import { extractRequest, writeRequest } from "../src/prompts";
import { withRetry } from "../src/service";
import { parseExtraction, parseWriting } from "../src/validate";

interface Offer {
  id: string;
  text: string;
  expectTags?: string[];
  notTags?: string[];
  gapWords?: string[];
  expectNotJob?: boolean;
  summaryMustNotContain?: string[];
}

const live = process.env.GEMINI_LIVE === "1" && !!process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

function mentions(label: string, word: string): boolean {
  const w = word.toLowerCase();
  const l = label.toLowerCase();
  // Short or symbol words ("Go", "C#", ".NET") need a boundary check; others a plain search.
  if (/^[a-z]{1,3}$/.test(w)) return new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(l);
  return l.includes(w);
}

describe.skipIf(!live)(`evaluation with ${model}`, () => {
  const llm = new GeminiProvider(process.env.GEMINI_API_KEY ?? "", model);

  it("runs every offer and reports", async () => {
    const offers = [...(data.offers as Offer[]), ...(data.negatives as Offer[])];
    const rows: Array<Record<string, unknown>> = [];
    let failures = 0;

    for (const o of offers) {
      const started = Date.now();
      const problems: string[] = [];
      try {
        const extraction = parseExtraction(await withRetry(llm, extractRequest(o.text)));
        if (o.expectNotJob) {
          if (extraction.isJobDescription && extraction.requirements.length > 0) problems.push("accepted as a job");
          rows.push({ id: o.id, ms: Date.now() - started, ok: problems.length === 0, problems });
          failures += problems.length ? 1 : 0;
          continue;
        }
        const tags = new Set<string>(extraction.requirements.flatMap((r) => r.tags));
        const result = matchRequirements(extraction.requirements, knowledge);
        for (const t of o.expectTags ?? []) if (!tags.has(t)) problems.push(`missed ${t}`);
        for (const t of o.notTags ?? []) if (tags.has(t)) problems.push(`overclaimed ${t}`);
        for (const entry of o.gapWords ?? []) {
          const words = entry.split("|");
          const hits = result.requirements.filter((r) => words.some((w) => mentions(r.label, w)));
          // A dropped requirement hides a gap and inflates the score.
          if (hits.length === 0) problems.push(`dropped ${entry}`);
          for (const r of hits) if (r.level === "professional" || r.level === "built") problems.push(`"${r.label}" shown as ${r.level}`);
        }
        let summary = "";
        let generated = false;
        if (result.top.length) {
          try {
            const writing = parseWriting(await withRetry(llm, writeRequest(extraction.role, result, knowledge)), result);
            summary = writing.summary;
            generated = writing.generated;
          } catch {
            /* fallback is fine for the report */
          }
        }
        for (const s of o.summaryMustNotContain ?? []) if (summary.toLowerCase().includes(s.toLowerCase())) problems.push(`summary says "${s}"`);
        const ms = Date.now() - started;
        rows.push({
          id: o.id,
          ms,
          score: result.score,
          generated,
          ok: problems.length === 0,
          problems,
          reqs: result.requirements.map((r) => `${r.label} [${r.level}]`),
        });
        failures += problems.length ? 1 : 0;
      } catch (err) {
        rows.push({ id: o.id, ok: false, problems: [`error: ${err instanceof Error ? err.message : String(err)}`] });
        failures++;
      }
      await pause(7000); // stay under the free tier's per-minute limit
    }

    const timed = rows.filter((r) => typeof r.ms === "number").map((r) => r.ms as number).sort((a, b) => a - b);
    console.log(
      JSON.stringify({
        evalReport: {
          model,
          offers: rows.length,
          passed: rows.length - failures,
          generatedSummaries: rows.filter((r) => r.generated).length,
          medianMs: timed[Math.floor(timed.length / 2)],
          maxMs: timed.at(-1),
          rows,
        },
      }),
    );
    expect(rows.length).toBe(offers.length);
  }, 600_000);
});
