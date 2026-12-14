import { describe, expect, it } from "vitest";
import { handle, type Env, type RateLimiter } from "../src/index";
import { LlmError } from "../src/llm/provider";
import { EXTRACTION, FakeLlm, JOB } from "./fakes";

const ORIGIN = "https://chouaibmoumnii.github.io";
const env: Env = { ALLOWED_ORIGINS: `${ORIGIN},http://localhost:5173`, GEMINI_MODEL: "test" };

const post = (path: string, body: unknown, origin: string | null = ORIGIN) =>
  new Request(`https://api.test${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
    body: JSON.stringify(body),
  });

async function lines(res: Response): Promise<Array<Record<string, unknown>>> {
  const text = await res.text();
  return text.trim().split("\n").map((l) => JSON.parse(l));
}

const denyAll: RateLimiter = { limit: async () => ({ success: false }) };

describe("HTTP API", () => {
  it("answers CORS preflight only for allowed origins", async () => {
    const pre = (origin: string) => handle(new Request("https://api.test/match", { method: "OPTIONS", headers: { origin } }), env);
    const yes = await pre(ORIGIN);
    expect(yes.status).toBe(204);
    expect(yes.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect((await pre("https://evil.example")).status).toBe(403);
  });

  it("rejects posts from other origins", async () => {
    const res = await handle(post("/match", { job: JOB }, "https://evil.example"), env, { llm: new FakeLlm({}) });
    expect(res.status).toBe(403);
  });

  it("validates the job text length", async () => {
    const llm = new FakeLlm({});
    expect((await handle(post("/match", { job: "too short" }), env, { llm })).status).toBe(400);
    expect((await handle(post("/match", { job: "x".repeat(12_001) }), env, { llm })).status).toBe(413);
    expect(llm.calls).toHaveLength(0);
  });

  it("says when the AI is not configured", async () => {
    expect((await handle(post("/match", { job: JOB }), env)).status).toBe(503);
  });

  it("rate-limits before calling the model", async () => {
    const llm = new FakeLlm({ extract: EXTRACTION });
    const res = await handle(post("/match", { job: JOB }), { ...env, RATE_LIMITER: denyAll }, { llm });
    expect(res.status).toBe(429);
    expect(llm.calls).toHaveLength(0);
  });

  it("streams the stages, then a cited result", async () => {
    const llm = new FakeLlm({
      extract: EXTRACTION,
      write: () => ({
        summary: "Professional MERN and AI experience matching the core of this role.",
        summaryFactIds: ["mil-mern"],
        projects: [{ sourceId: "millesima", why: "Same stack, shipped in production with CI/CD.", factIds: ["mil-mern", "mil-devops"] }],
      }),
    });
    const res = await handle(post("/match", { job: JOB }), env, { llm });
    expect(res.headers.get("content-type")).toContain("ndjson");
    const out = await lines(res);
    expect(out.slice(0, 3)).toEqual([
      { type: "stage", stage: "reading" },
      { type: "stage", stage: "matching" },
      { type: "stage", stage: "writing" },
    ]);
    const data = out[3].data as Record<string, any>;
    expect(out[3].type).toBe("result");
    expect(data.score).toBe(86);
    expect(data.generated).toBe(true);
    expect(data.top[0].id).toBe("millesima");
    expect(data.top[0].facts.map((f: { id: string }) => f.id)).toEqual(["mil-mern", "mil-devops"]);
    expect(data.gaps).toEqual(["Rust"]);
    // The visitor's text goes in the extraction prompt only, wrapped as data.
    expect(llm.calls[0].user).toContain("<job>");
    expect(llm.calls[1].user).not.toContain("Remote-friendly team in Paris");
  });

  it("rejects a project note citing a fact that was not given for that project", async () => {
    // mil-reco exists, but recommendations are not asked for in this job, so it was not given to the model.
    const llm = new FakeLlm({
      extract: EXTRACTION,
      write: { summary: "Strong fit.", summaryFactIds: ["mil-mern"], projects: [{ sourceId: "millesima", why: "Built recommendation engines there.", factIds: ["mil-reco"] }] },
    });
    const data = (await lines(await handle(post("/match", { job: JOB }), env, { llm }))).at(-1)!.data as Record<string, any>;
    expect(data.top[0].why).toMatch(/^Covers /);
  });

  it("keeps the score when the write-up fails", async () => {
    const llm = new FakeLlm({
      extract: EXTRACTION,
      write: () => {
        throw new LlmError("quota", "quota");
      },
    });
    const out = await lines(await handle(post("/match", { job: JOB }), env, { llm }));
    const data = out.at(-1)!.data as Record<string, any>;
    expect(data.score).toBe(86);
    expect(data.generated).toBe(false);
  });

  it("retries a malformed write-up once before falling back", async () => {
    let calls = 0;
    const llm = new FakeLlm({
      extract: EXTRACTION,
      write: () => {
        calls++;
        if (calls === 1) throw new LlmError("model returned invalid JSON", "bad_output");
        return {
          summary: "Professional MERN and AI experience matching the core of this role.",
          summaryFactIds: ["mil-mern"],
          projects: [],
        };
      },
    });
    const out = await lines(await handle(post("/match", { job: JOB }), env, { llm }));
    expect(calls).toBe(2);
    expect((out.at(-1)!.data as Record<string, unknown>).generated).toBe(true);
  });

  it("reports text that is not a job description", async () => {
    const llm = new FakeLlm({ extract: { isJobDescription: false, role: "", requirements: [] } });
    const out = await lines(await handle(post("/match", { job: JOB }), env, { llm }));
    expect(out.at(-1)).toMatchObject({ type: "error", code: "not_a_job" });
  });

  it("reports quota errors on the first call", async () => {
    const llm = new FakeLlm({
      extract: () => {
        throw new LlmError("quota", "quota");
      },
    });
    const out = await lines(await handle(post("/match", { job: JOB }), env, { llm }));
    expect(out.at(-1)).toMatchObject({ type: "error", code: "busy" });
  });

  it("answers questions with cited facts, and refuses without them", async () => {
    const good = await handle(post("/ask", { question: "Has he used MongoDB at work?" }), env, {
      llm: new FakeLlm({ ask: { answerable: true, answer: "Yes, at Millesima on the MERN stack.", factIds: ["mil-mern"] } }),
    });
    const body = (await good.json()) as Record<string, any>;
    expect(body.answerable).toBe(true);
    expect(body.facts[0]).toMatchObject({ id: "mil-mern", source: "Full-Stack Developer · Millesima Technologies" });

    const bad = await handle(post("/ask", { question: "What is his salary?" }), env, {
      llm: new FakeLlm({ ask: { answerable: true, answer: "50k", factIds: ["salary"] } }),
    });
    expect(((await bad.json()) as Record<string, unknown>).answerable).toBe(false);
  });

  it("exposes a health check", async () => {
    const res = await handle(new Request("https://api.test/health"), env);
    expect(await res.json()).toMatchObject({ ok: true, model: "test" });
  });
});
