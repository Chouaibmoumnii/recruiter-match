/**
 * Calls the real model with the exact requests the API sends. Skipped unless
 * GEMINI_LIVE=1 and GEMINI_API_KEY are set (manual "Gemini live check" workflow).
 */
import { describe, expect, it } from "vitest";
import { EXAMPLES } from "../../web/src/content";
import { knowledge } from "../src/knowledge";
import { GeminiProvider } from "../src/llm/gemini";
import { matchRequirements } from "../src/match";
import { extractRequest, writeRequest } from "../src/prompts";
import { runAsk, runMatch } from "../src/service";
import { parseExtraction } from "../src/validate";

const live = process.env.GEMINI_LIVE === "1" && !!process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

describe.skipIf(!live)(`live model ${model}`, () => {
  const llm = new GeminiProvider(process.env.GEMINI_API_KEY ?? "", model);

  for (const ex of EXAMPLES) {
    it(`matches the example "${ex.label}"`, async () => {
      const started = Date.now();
      const res = await runMatch(ex.text, llm, knowledge, () => {});
      console.log(
        JSON.stringify({
          example: ex.label,
          ms: Date.now() - started,
          score: res.score,
          generated: res.generated,
          summary: res.summary,
          reqs: res.requirements.map((r) => `${r.label}:${r.level}:${r.facts.map((f) => f.id).join("|")}`),
        }),
      );
      expect(res.requirements.length).toBeGreaterThan(3);
    }, 60_000);

    it(`explains the write-up for "${ex.label}"`, async () => {
      // Same steps as runMatch, but shows why a write-up would be rejected.
      const extraction = parseExtraction(await llm.generateJson(extractRequest(ex.text)));
      const result = matchRequirements(extraction.requirements, knowledge);
      try {
        const raw = (await llm.generateJson(writeRequest(extraction.role, result, knowledge))) as {
          summary?: string;
          summaryFactIds?: string[];
          projects?: Array<{ sourceId: string; why?: string; factIds?: string[] }>;
        };
        const allowed = new Set([...result.top.flatMap((m) => m.facts.map((f) => f.id)), ...result.requirements.flatMap((r) => r.factIds)]);
        console.log(
          JSON.stringify({
            example: ex.label,
            summaryChars: raw.summary?.length ?? 0,
            summaryIds: raw.summaryFactIds ?? [],
            badSummaryIds: (raw.summaryFactIds ?? []).filter((id) => !allowed.has(id)),
            projects: (raw.projects ?? []).map((p) => {
              const own = new Set(result.top.find((t) => t.source.id === p.sourceId)?.facts.map((f) => f.id) ?? []);
              return { sourceId: p.sourceId, whyChars: p.why?.length ?? 0, ids: p.factIds ?? [], foreignIds: (p.factIds ?? []).filter((id) => !own.has(id)) };
            }),
          }),
        );
      } catch (err) {
        console.log(JSON.stringify({ example: ex.label, writeError: err instanceof Error ? err.message : String(err) }));
      }
    }, 60_000);
  }

  it("reads each example 4 times and reports any failure", async () => {
    const { LlmError } = await import("../src/llm/provider");
    const report: string[] = [];
    for (const ex of EXAMPLES) {
      for (let i = 0; i < 4; i++) {
        const t = Date.now();
        try {
          await llm.generateJson(extractRequest(ex.text));
          report.push(`${ex.label} #${i}: ok ${Date.now() - t}ms`);
        } catch (err) {
          report.push(`${ex.label} #${i}: ${err instanceof LlmError ? err.kind + " " + err.message : String(err)} ${Date.now() - t}ms`);
        }
      }
    }
    console.log(JSON.stringify({ extractionRuns: report }));
  }, 180_000);

  it("answers a question with sources", async () => {
    const res = await runAsk("Has he deployed to Azure?", llm, knowledge);
    console.log(JSON.stringify({ answerable: res.answerable, answer: res.answer }));
    expect(res.answerable).toBe(true);
  }, 30_000);
});
