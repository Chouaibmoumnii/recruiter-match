import type { Knowledge } from "./knowledge";
import type { Importance, MatchResult, Requirement } from "./match";
import { isSkillTag } from "./skills";

export interface Extraction {
  isJobDescription: boolean;
  role: string;
  requirements: Requirement[];
}

const clip = (s: unknown, max: number): string => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Keeps only well-formed requirements and known skill tags. */
export function parseExtraction(raw: unknown): Extraction {
  const o = (raw ?? {}) as Record<string, unknown>;
  const list = Array.isArray(o.requirements) ? o.requirements : [];
  const requirements: Requirement[] = [];
  for (const item of list.slice(0, 15)) {
    const r = (item ?? {}) as Record<string, unknown>;
    const label = clip(r.label, 60);
    if (!label) continue;
    const importance: Importance = r.importance === "nice" ? "nice" : "must";
    const tags = (Array.isArray(r.tags) ? r.tags : [])
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim().toLowerCase())
      .filter(isSkillTag);
    requirements.push({ label, importance, tags: [...new Set(tags)].slice(0, 4) });
  }
  return {
    isJobDescription: o.isJobDescription !== false,
    role: clip(o.role, 80) || "this role",
    requirements,
  };
}

export interface ProjectNote {
  sourceId: string;
  why: string;
  factIds: string[];
  generated: boolean;
}

export interface Writing {
  summary: string;
  summaryFactIds: string[];
  projects: ProjectNote[];
  /** False when the model's text was rejected and a template was used instead. */
  generated: boolean;
}

/** Template text used when the model is unavailable or cites facts it was not given. */
export function fallbackWriting(result: MatchResult): Writing {
  const strengths = result.requirements.filter((r) => r.level === "professional" || r.level === "built").map((r) => r.label);
  const summary = strengths.length
    ? `Hands-on experience with ${strengths.slice(0, 4).join(", ")}.${result.gaps.length ? ` Less evidence for ${result.gaps.slice(0, 2).join(" and ")}.` : ""}`
    : "Few direct matches with this role's requirements in Chouaib's documented work.";
  return {
    summary,
    summaryFactIds: [],
    generated: false,
    projects: result.top.map((m) => ({
      sourceId: m.source.id,
      why: `Covers ${m.requirements.slice(0, 3).join(", ")}.`,
      factIds: m.facts.slice(0, 3).map((f) => f.id),
      generated: false,
    })),
  };
}

/**
 * Accepts the model's text only where every cited fact was actually given to it
 * for that project. Anything else falls back to the template, claim by claim.
 */
/** Ids belong in the factIds fields; models sometimes also write them inline as "[a-b, c-d]". */
export function stripInlineIds(text: string): string {
  return text.replace(/\s*\[[a-z0-9]+(?:-[a-z0-9]+)*(?:\s*,\s*[a-z0-9]+(?:-[a-z0-9]+)*)*\]/g, "").replace(/\s+([.,;:])/g, "$1").trim();
}

export function parseWriting(raw: unknown, result: MatchResult): Writing {
  const fallback = fallbackWriting(result);
  const o = (raw ?? {}) as Record<string, unknown>;
  const allowed = new Set(result.top.flatMap((m) => m.facts.map((f) => f.id)));
  for (const r of result.requirements) for (const id of r.factIds) allowed.add(id);

  const summaryIds = (Array.isArray(o.summaryFactIds) ? o.summaryFactIds : []).filter((x): x is string => typeof x === "string");
  const summary = stripInlineIds(clip(o.summary, 320));
  const summaryOk = summary.length >= 20 && summaryIds.length > 0 && summaryIds.every((id) => allowed.has(id));

  const notes = Array.isArray(o.projects) ? (o.projects as Array<Record<string, unknown>>) : [];
  const projects = fallback.projects.map((fb) => {
    const m = result.top.find((t) => t.source.id === fb.sourceId)!;
    const own = new Set(m.facts.map((f) => f.id));
    const note = notes.find((n) => n.sourceId === fb.sourceId);
    if (!note) return fb;
    const ids = (Array.isArray(note.factIds) ? note.factIds : []).filter((x): x is string => typeof x === "string");
    const why = stripInlineIds(clip(note.why, 240));
    if (why.length < 15 || ids.length === 0 || !ids.every((id) => own.has(id))) return fb;
    return { sourceId: fb.sourceId, why, factIds: ids, generated: true };
  });

  return {
    summary: summaryOk ? summary : fallback.summary,
    summaryFactIds: summaryOk ? summaryIds : [],
    projects,
    generated: summaryOk,
  };
}

export interface Answer {
  answerable: boolean;
  answer: string;
  factIds: string[];
}

export const UNANSWERABLE =
  "I don't have evidence about that in Chouaib's documented work. The quickest way to know is to ask him directly.";

export function parseAnswer(raw: unknown, kb: Knowledge): Answer {
  const o = (raw ?? {}) as Record<string, unknown>;
  const ids = (Array.isArray(o.factIds) ? o.factIds : []).filter((x): x is string => typeof x === "string");
  const answer = stripInlineIds(clip(o.answer, 600));
  if (o.answerable !== true || ids.length === 0 || !answer || !ids.every((id) => kb.factById.has(id))) {
    return { answerable: false, answer: UNANSWERABLE, factIds: [] };
  }
  return { answerable: true, answer, factIds: [...new Set(ids)] };
}
