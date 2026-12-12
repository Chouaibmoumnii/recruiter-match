/**
 * A language model that returns JSON matching a schema. Kept minimal so the
 * provider (Gemini free tier, Gemini paid, Workers AI...) can change by config.
 */
export interface JsonSchema {
  type: "object" | "array" | "string" | "number" | "integer" | "boolean";
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: string[];
  maxItems?: number;
}

export interface JsonRequest {
  system: string;
  user: string;
  schema: JsonSchema;
  maxOutputTokens?: number;
}

export interface LlmProvider {
  readonly name: string;
  generateJson(req: JsonRequest, signal?: AbortSignal): Promise<unknown>;
}

export class LlmError extends Error {
  constructor(
    message: string,
    readonly kind: "quota" | "upstream" | "bad_output" | "timeout",
  ) {
    super(message);
  }
}
