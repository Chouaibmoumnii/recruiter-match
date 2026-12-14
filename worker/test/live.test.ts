/**
 * Calls the real model with the exact requests the API sends. Skipped unless
 * GEMINI_LIVE=1 and GEMINI_API_KEY are set (manual "Gemini key check" workflow).
 */
import { describe, expect, it } from "vitest";
import { knowledge } from "../src/knowledge";
import { GeminiProvider } from "../src/llm/gemini";
import { runAsk, runMatch } from "../src/service";
import { JOB } from "./fakes";

const live = process.env.GEMINI_LIVE === "1" && !!process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

describe.skipIf(!live)(`live model ${model}`, () => {
  const llm = new GeminiProvider(process.env.GEMINI_API_KEY ?? "", model);

  it("runs a full match", async () => {
    const stages: string[] = [];
    const started = Date.now();
    const res = await runMatch(JOB, llm, knowledge, (s) => stages.push(s));
    console.log(JSON.stringify({ ms: Date.now() - started, score: res.score, generated: res.generated, role: res.role, summary: res.summary, gaps: res.gaps, reqs: res.requirements.map((r) => `${r.label}:${r.level}`) }));
    expect(stages).toEqual(["reading", "matching", "writing"]);
    expect(res.requirements.length).toBeGreaterThan(3);
  }, 60_000);

  it("answers a question with sources", async () => {
    const res = await runAsk("Has he deployed to Azure?", llm, knowledge);
    console.log(JSON.stringify({ answerable: res.answerable, answer: res.answer }));
    expect(res.answerable).toBe(true);
  }, 30_000);
});
