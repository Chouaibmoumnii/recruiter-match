import { afterEach, describe, expect, it, vi } from "vitest";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
}

async function client() {
  vi.resetModules();
  vi.stubEnv("VITE_API_URL", "https://api.test/");
  return import("./client");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("match()", () => {
  it("reads stages and the result even when lines are split across chunks", async () => {
    const lines = [
      JSON.stringify({ type: "stage", stage: "reading" }),
      JSON.stringify({ type: "stage", stage: "matching" }),
      JSON.stringify({ type: "result", data: { role: "Dev", score: 70 } }),
    ].join("\n") + "\n";
    const cut = [lines.slice(0, 10), lines.slice(10, 47), lines.slice(47)];
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(streamOf(cut), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { match } = await client();
    const stages: string[] = [];
    const data = await match("job text", (s) => stages.push(s));
    expect(stages).toEqual(["reading", "matching"]);
    expect(data).toMatchObject({ role: "Dev", score: 70 });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/match");
  });

  it("turns a streamed error into an ApiError with the server's message", async () => {
    vi.stubGlobal("fetch", async () => new Response(streamOf([JSON.stringify({ type: "error", code: "not_a_job", message: "Paste the full offer." }) + "\n"])));
    const { match } = await client();
    await expect(match("x", () => {})).rejects.toMatchObject({ code: "not_a_job", message: "Paste the full offer." });
  });

  it("reads HTTP errors such as rate limiting", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ error: { code: "rate_limited", message: "Wait a minute." } }, { status: 429 }));
    const { match } = await client();
    await expect(match("x", () => {})).rejects.toMatchObject({ code: "rate_limited" });
  });

  it("reports network failures plainly", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    const { ask } = await client();
    await expect(ask("Has he used Docker?")).rejects.toMatchObject({ code: "network" });
  });
});
