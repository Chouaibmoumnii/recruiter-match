import { ApiError, type AskResponse, type MatchResponse, type Stage } from "./types";

const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export const apiConfigured = API_URL !== "";

const NETWORK = "Can't reach the service. Check your connection and try again.";

async function errorFrom(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    return new ApiError(body.error?.code ?? "unavailable", body.error?.message ?? "Something went wrong. Please try again.");
  } catch {
    return new ApiError("unavailable", "Something went wrong. Please try again.");
  }
}

/** Posts the job text and reports each server stage as it happens. */
export async function match(job: string, onStage: (s: Stage) => void, signal?: AbortSignal): Promise<MatchResponse> {
  // Compared to the raw env value so the build drops the mock entirely when unused.
  if (import.meta.env.VITE_API_URL === "mock") {
    const { mockMatch } = await import("./mock");
    return mockMatch(job, onStage, signal);
  }
  if (!apiConfigured) throw new ApiError("not_configured", "The live AI is being set up. Please come back soon.");

  let res: Response;
  try {
    res = await fetch(`${API_URL}/match`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ job }),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError("network", NETWORK);
  }
  if (!res.ok || !res.body) throw await errorFrom(res);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line) as
        | { type: "stage"; stage: Stage }
        | { type: "result"; data: MatchResponse }
        | { type: "error"; code: string; message: string };
      if (msg.type === "stage") onStage(msg.stage);
      else if (msg.type === "result") return msg.data;
      else throw new ApiError(msg.code, msg.message);
    }
    if (done) break;
  }
  throw new ApiError("unavailable", "The answer was cut off. Please try again.");
}

export async function ask(question: string, signal?: AbortSignal): Promise<AskResponse> {
  if (import.meta.env.VITE_API_URL === "mock") {
    const { mockAsk } = await import("./mock");
    return mockAsk(question);
  }
  if (!apiConfigured) throw new ApiError("not_configured", "The live AI is being set up. Please come back soon.");
  let res: Response;
  try {
    res = await fetch(`${API_URL}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question }),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError("network", NETWORK);
  }
  if (!res.ok) throw await errorFrom(res);
  return (await res.json()) as AskResponse;
}
