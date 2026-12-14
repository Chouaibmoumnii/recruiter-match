import { LlmError, type JsonRequest, type JsonSchema, type LlmProvider } from "./provider";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

type GeminiSchema = Record<string, unknown>;

/** Converts our small JSON schema into Gemini's OpenAPI-style response schema. */
export function toGeminiSchema(s: JsonSchema): GeminiSchema {
  const out: GeminiSchema = { type: s.type.toUpperCase() };
  if (s.description) out.description = s.description;
  if (s.enum) out.enum = s.enum;
  if (s.maxItems !== undefined) out.maxItems = s.maxItems;
  if (s.items) out.items = toGeminiSchema(s.items);
  if (s.properties) {
    out.properties = Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, toGeminiSchema(v)]));
    out.propertyOrdering = Object.keys(s.properties);
  }
  if (s.required) out.required = s.required;
  return out;
}

export class GeminiProvider implements LlmProvider {
  readonly name: string;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    // Wrapped: on Workers, calling a stored `fetch` as a method throws "Illegal invocation".
    private readonly fetchImpl: typeof fetch = (input, init) => fetch(input, init),
  ) {
    this.name = `gemini:${model}`;
  }

  async generateJson(req: JsonRequest, signal?: AbortSignal): Promise<unknown> {
    const generationConfig: Record<string, unknown> = {
      temperature: 0.1,
      maxOutputTokens: req.maxOutputTokens ?? 2048,
      responseMimeType: "application/json",
      responseSchema: toGeminiSchema(req.schema),
    };
    // Gemini 2.5 Flash "thinks" by default; it is not needed here and adds seconds.
    if (/^gemini-2\.5-flash/.test(this.model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };

    let res: Response;
    try {
      res = await this.fetchImpl(`${ENDPOINT}/${encodeURIComponent(this.model)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": this.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.system }] },
          contents: [{ role: "user", parts: [{ text: req.user }] }],
          generationConfig,
        }),
        signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw new LlmError("model timed out", "timeout");
      throw new LlmError("model unreachable", "upstream");
    }

    if (res.status === 429) throw new LlmError("model quota exceeded", "quota");
    if (!res.ok) {
      // Google's own error text (about the request shape or the key), never the prompt.
      let reason = "";
      try {
        const err = (await res.json()) as { error?: { status?: string; message?: string } };
        reason = [err.error?.status, err.error?.message].filter(Boolean).join(": ").slice(0, 200);
      } catch {
        /* not JSON */
      }
      throw new LlmError(`model returned ${res.status}${reason ? ` (${reason})` : ""}`, "upstream");
    }

    const body = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    try {
      return JSON.parse(text);
    } catch {
      throw new LlmError("model returned invalid JSON", "bad_output");
    }
  }
}
