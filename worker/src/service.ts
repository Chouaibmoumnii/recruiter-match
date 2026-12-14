import type { Knowledge, Source } from "./knowledge";
import { matchRequirements, type MatchResult } from "./match";
import { LlmError, type JsonRequest, type LlmProvider } from "./llm/provider";
import { askRequest, extractRequest, writeRequest } from "./prompts";
import { fallbackWriting, parseAnswer, parseExtraction, parseWriting, type Answer, type Writing } from "./validate";

export type Stage = "reading" | "matching" | "writing";

export interface FactView {
  id: string;
  text: string;
  evidence: string;
}

export interface MatchResponse {
  role: string;
  score: number;
  verdict: MatchResult["verdict"];
  summary: string;
  requirements: Array<{ label: string; importance: string; level: string; facts: FactView[] }>;
  top: Array<{
    id: string;
    title: string;
    kind: Source["kind"];
    period?: string;
    url?: string;
    demo?: string;
    image?: string;
    why: string;
    matches: string[];
    facts: FactView[];
  }>;
  gaps: string[];
  generated: boolean;
}

export class NotAJobError extends Error {}

function view(kb: Knowledge, ids: string[]): FactView[] {
  return ids
    .map((id) => kb.factById.get(id))
    .filter((f) => f !== undefined)
    .map((f) => ({ id: f.id, text: f.text, evidence: f.evidence }));
}

/** One retry for a transient or malformed answer; quota and timeouts would only waste time. */
export async function withRetry(llm: LlmProvider, req: JsonRequest, signal?: AbortSignal): Promise<unknown> {
  try {
    return await llm.generateJson(req, signal);
  } catch (err) {
    if (!(err instanceof LlmError) || err.kind === "quota" || err.kind === "timeout" || signal?.aborted) throw err;
    console.log(JSON.stringify({ retry: true, kind: err.kind, detail: err.message }));
    // Google answers 503 "high demand" in short spikes: give it a moment.
    await new Promise((r) => setTimeout(r, 1500));
    return llm.generateJson(req, signal);
  }
}

export async function runMatch(
  jobText: string,
  llm: LlmProvider,
  kb: Knowledge,
  onStage: (s: Stage) => void = () => {},
  signal?: AbortSignal,
): Promise<MatchResponse> {
  onStage("reading");
  const extraction = parseExtraction(await withRetry(llm, extractRequest(jobText), signal));
  if (!extraction.isJobDescription || extraction.requirements.length === 0) throw new NotAJobError();

  onStage("matching");
  const result = matchRequirements(extraction.requirements, kb);

  onStage("writing");
  let writing: Writing;
  if (result.top.length === 0) {
    writing = fallbackWriting(result);
  } else {
    const request = writeRequest(extraction.role, result, kb);
    try {
      writing = parseWriting(await withRetry(llm, request, signal), result);
    } catch (err) {
      // The numbers are already computed; a failed write-up must not lose them.
      if (!(err instanceof LlmError)) throw err;
      console.log(JSON.stringify({ route: "match", stage: "writing", kind: err.kind, detail: err.message }));
      writing = fallbackWriting(result);
    }
  }

  return {
    role: extraction.role,
    score: result.score,
    verdict: result.verdict,
    summary: writing.summary,
    requirements: result.requirements.map((r) => ({
      label: r.label,
      importance: r.importance,
      level: r.level,
      facts: view(kb, r.factIds.slice(0, 3)),
    })),
    top: result.top.map((m) => {
      const note = writing.projects.find((p) => p.sourceId === m.source.id);
      return {
        id: m.source.id,
        title: m.source.title,
        kind: m.source.kind,
        period: m.source.period,
        url: m.source.url,
        demo: m.source.demo,
        image: m.source.image,
        why: note?.why ?? "",
        matches: m.requirements,
        facts: view(kb, note?.factIds.length ? note.factIds : m.facts.slice(0, 3).map((f) => f.id)),
      };
    }),
    gaps: result.gaps,
    generated: writing.generated,
  };
}

export interface AskResponse extends Answer {
  facts: Array<FactView & { source: string; url?: string }>;
}

export async function runAsk(question: string, llm: LlmProvider, kb: Knowledge, signal?: AbortSignal): Promise<AskResponse> {
  const answer = parseAnswer(await withRetry(llm, askRequest(question, kb), signal), kb);
  return {
    ...answer,
    facts: answer.factIds.map((id) => {
      const f = kb.factById.get(id)!;
      const s = kb.sourceById.get(f.source)!;
      return { id, text: f.text, evidence: f.evidence, source: s.title, url: s.url };
    }),
  };
}
