import { knowledge } from "./knowledge";
import { GeminiProvider } from "./llm/gemini";
import { LlmError, type LlmProvider } from "./llm/provider";
import { NotAJobError, runAsk, runMatch, type Stage } from "./service";

/** gemini-2.5-flash is closed to new accounts; Google points to this one. */
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  ALLOWED_ORIGINS?: string;
  /** Per visitor. */
  RATE_LIMITER?: RateLimiter;
  /** Whole site, protects the free model quota. */
  GLOBAL_LIMITER?: RateLimiter;
}

export const LIMITS = { jobMin: 200, jobMax: 12_000, questionMin: 3, questionMax: 500, timeoutMs: 25_000 };

type Deps = { llm?: LlmProvider };

function allowedOrigin(req: Request, env: Env): string | null {
  const origin = req.headers.get("origin");
  if (!origin) return null;
  const list = (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return list.includes(origin) ? origin : null;
}

function cors(origin: string | null): Record<string, string> {
  return origin
    ? {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "86400",
        vary: "origin",
      }
    : { vary: "origin" };
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(origin) },
  });
}

function error(code: string, message: string, status: number, origin: string | null): Response {
  return json({ error: { code, message } }, status, origin);
}

async function readText(req: Request, field: string): Promise<string | null> {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    return typeof body[field] === "string" ? (body[field] as string).trim() : null;
  } catch {
    return null;
  }
}

async function underLimit(req: Request, env: Env): Promise<boolean> {
  const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
  if (env.GLOBAL_LIMITER && !(await env.GLOBAL_LIMITER.limit({ key: "global" })).success) return false;
  if (env.RATE_LIMITER && !(await env.RATE_LIMITER.limit({ key: ip })).success) return false;
  return true;
}

function provider(env: Env, deps: Deps): LlmProvider | null {
  if (deps.llm) return deps.llm;
  if (!env.GEMINI_API_KEY) return null;
  return new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL || DEFAULT_MODEL);
}

function llmFailure(err: unknown): { code: string; message: string; status: number } {
  if (err instanceof NotAJobError) {
    return { code: "not_a_job", message: "This doesn't look like a job description. Paste the full offer.", status: 422 };
  }
  if (err instanceof LlmError && err.kind === "quota") {
    return { code: "busy", message: "The free AI quota is used up for now. Please try again in a few minutes.", status: 503 };
  }
  if (err instanceof LlmError && err.kind === "timeout") {
    return { code: "timeout", message: "The AI took too long to answer. Please try again.", status: 504 };
  }
  return { code: "unavailable", message: "The AI service is unavailable right now. Please try again.", status: 503 };
}

function logError(route: string, err: unknown): void {
  // Never log the visitor's text: only what kind of failure happened.
  const kind = err instanceof LlmError ? err.kind : err instanceof NotAJobError ? "not_a_job" : "internal";
  // LlmError messages are our own (e.g. "model returned 400"); other errors could quote input, so they get no detail.
  console.log(JSON.stringify({ route, kind, detail: err instanceof LlmError ? err.message : undefined }));
}

export async function handle(req: Request, env: Env, deps: Deps = {}): Promise<Response> {
  const url = new URL(req.url);
  const origin = allowedOrigin(req, env);

  if (req.method === "OPTIONS") return new Response(null, { status: origin ? 204 : 403, headers: cors(origin) });

  if (req.method === "GET" && url.pathname === "/health") {
    return json({ ok: true, facts: knowledge.facts.length, model: env.GEMINI_MODEL || DEFAULT_MODEL }, 200, origin);
  }

  if (req.method !== "POST" || (url.pathname !== "/match" && url.pathname !== "/ask")) {
    return error("not_found", "Not found.", 404, origin);
  }
  if (!origin) return error("forbidden", "Origin not allowed.", 403, null);

  const llm = provider(env, deps);
  if (!llm) return error("unavailable", "The AI service is not configured.", 503, origin);

  if (url.pathname === "/ask") {
    const question = await readText(req, "question");
    if (!question || question.length < LIMITS.questionMin) return error("bad_request", "Ask a question.", 400, origin);
    if (question.length > LIMITS.questionMax) return error("too_long", `Keep it under ${LIMITS.questionMax} characters.`, 413, origin);
    if (!(await underLimit(req, env))) return error("rate_limited", "Too many requests. Please wait a minute.", 429, origin);
    try {
      return json(await runAsk(question, llm, knowledge, AbortSignal.timeout(LIMITS.timeoutMs)), 200, origin);
    } catch (err) {
      logError("ask", err);
      const f = llmFailure(err);
      return error(f.code, f.message, f.status, origin);
    }
  }

  const job = await readText(req, "job");
  if (!job || job.length < LIMITS.jobMin) {
    return error("too_short", `Paste the full job description (at least ${LIMITS.jobMin} characters).`, 400, origin);
  }
  if (job.length > LIMITS.jobMax) {
    return error("too_long", `The description is too long (max ${LIMITS.jobMax.toLocaleString("en")} characters).`, 413, origin);
  }
  if (!(await underLimit(req, env))) return error("rate_limited", "Too many requests. Please wait a minute.", 429, origin);

  // Stream progress as NDJSON so the page shows real stages, then the result.
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send = (obj: unknown) => writer.write(enc.encode(JSON.stringify(obj) + "\n"));

  const work = (async () => {
    try {
      const data = await runMatch(job, llm, knowledge, (stage: Stage) => void send({ type: "stage", stage }), AbortSignal.timeout(LIMITS.timeoutMs));
      await send({ type: "result", data });
    } catch (err) {
      logError("match", err);
      const f = llmFailure(err);
      await send({ type: "error", code: f.code, message: f.message });
    } finally {
      await writer.close();
    }
  })();

  return Object.assign(
    new Response(readable, {
      status: 200,
      headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", ...cors(origin) },
    }),
    { work },
  );
}

export default {
  async fetch(req: Request, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
    const res = await handle(req, env);
    const work = (res as Response & { work?: Promise<void> }).work;
    if (work) ctx.waitUntil(work);
    return res;
  },
};
