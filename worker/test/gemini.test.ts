import { describe, expect, it } from "vitest";
import { GeminiProvider, toGeminiSchema } from "../src/llm/gemini";
import { LlmError } from "../src/llm/provider";

const req = {
  system: "sys",
  user: "<job>x</job>",
  schema: { type: "object" as const, properties: { a: { type: "array" as const, items: { type: "string" as const, enum: ["x"] } } }, required: ["a"] },
};

function fakeFetch(status: number, body: unknown) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

const ok = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] });

describe("toGeminiSchema", () => {
  it("upper-cases types and keeps enums, items and ordering", () => {
    expect(toGeminiSchema(req.schema)).toEqual({
      type: "OBJECT",
      properties: { a: { type: "ARRAY", items: { type: "STRING", enum: ["x"] } } },
      propertyOrdering: ["a"],
      required: ["a"],
    });
  });
});

describe("GeminiProvider", () => {
  it("sends the key in a header, never in the URL, and parses the JSON answer", async () => {
    const { fn, calls } = fakeFetch(200, ok('{"a":["x"]}'));
    const out = await new GeminiProvider("KEY", "gemini-2.5-flash", fn).generateJson(req);
    expect(out).toEqual({ a: ["x"] });
    expect(calls[0].url).not.toContain("KEY");
    expect((calls[0].init.headers as Record<string, string>)["x-goog-api-key"]).toBe("KEY");
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
  });

  it("only sets a thinking budget for 2.5 Flash models", async () => {
    const { fn, calls } = fakeFetch(200, ok("{}"));
    await new GeminiProvider("KEY", "some-other-model", fn).generateJson(req);
    expect(JSON.parse(String(calls[0].init.body)).generationConfig.thinkingConfig).toBeUndefined();
  });

  it("maps quota, upstream and malformed answers to typed errors", async () => {
    const kinds = async (status: number, body: unknown) => {
      try {
        await new GeminiProvider("KEY", "m", fakeFetch(status, body).fn).generateJson(req);
        return "none";
      } catch (e) {
        return (e as LlmError).kind;
      }
    };
    expect(await kinds(429, {})).toBe("quota");
    expect(await kinds(500, {})).toBe("upstream");
    expect(await kinds(200, ok("not json"))).toBe("bad_output");
  });
});
