import raw from "../../knowledge/facts.json";
import { isSkillTag, type SkillTag } from "./skills";

export type Evidence = "professional" | "built" | "listed";
export type SourceKind = "experience" | "project" | "education" | "cv";

export interface Source {
  id: string;
  kind: SourceKind;
  title: string;
  summary: string;
  period?: string;
  url?: string;
  demo?: string;
  image?: string;
}

export interface Fact {
  id: string;
  source: string;
  evidence: Evidence;
  skills: SkillTag[];
  text: string;
}

export interface Knowledge {
  sources: Source[];
  facts: Fact[];
  sourceById: Map<string, Source>;
  factById: Map<string, Fact>;
}

const EVIDENCE: readonly Evidence[] = ["professional", "built", "listed"];
const KINDS: readonly SourceKind[] = ["experience", "project", "education", "cv"];

/** Parses and checks the knowledge file. Throws on the first inconsistency. */
export function loadKnowledge(input: unknown): Knowledge {
  const data = input as { sources?: unknown; facts?: unknown };
  if (!Array.isArray(data.sources) || !Array.isArray(data.facts)) {
    throw new Error("knowledge: sources and facts must be arrays");
  }
  const sources = data.sources as Source[];
  const sourceById = new Map<string, Source>();
  for (const s of sources) {
    if (!s.id || !s.title || !KINDS.includes(s.kind)) throw new Error(`knowledge: bad source ${s.id}`);
    if (sourceById.has(s.id)) throw new Error(`knowledge: duplicate source ${s.id}`);
    sourceById.set(s.id, s);
  }
  const factById = new Map<string, Fact>();
  const facts: Fact[] = [];
  for (const f of data.facts as Array<Record<string, unknown>>) {
    const id = String(f.id ?? "");
    const source = String(f.source ?? "");
    const evidence = f.evidence as Evidence;
    const skills = f.skills as string[];
    const text = String(f.text ?? "");
    if (!id || factById.has(id)) throw new Error(`knowledge: missing or duplicate fact id ${id}`);
    if (!sourceById.has(source)) throw new Error(`knowledge: fact ${id} has unknown source ${source}`);
    if (!EVIDENCE.includes(evidence)) throw new Error(`knowledge: fact ${id} has bad evidence`);
    if (!Array.isArray(skills) || skills.length === 0) throw new Error(`knowledge: fact ${id} has no skills`);
    for (const tag of skills) {
      if (!isSkillTag(tag)) throw new Error(`knowledge: fact ${id} has unknown skill ${tag}`);
    }
    if (text.length < 10) throw new Error(`knowledge: fact ${id} text too short`);
    const fact: Fact = { id, source, evidence, skills: skills as SkillTag[], text };
    factById.set(id, fact);
    facts.push(fact);
  }
  return { sources, facts, sourceById, factById };
}

export const knowledge: Knowledge = loadKnowledge(raw);
