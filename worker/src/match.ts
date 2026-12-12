import type { Evidence, Fact, Knowledge, Source } from "./knowledge";
import { SKILLS, type SkillTag } from "./skills";

export type Importance = "must" | "nice";

/** A requirement read from the job description, mapped to canonical skills. */
export interface Requirement {
  label: string;
  importance: Importance;
  tags: SkillTag[];
}

export type Level = Evidence | "gap";

export interface RequirementMatch {
  label: string;
  importance: Importance;
  level: Level;
  factIds: string[];
}

export interface SourceMatch {
  source: Source;
  score: number;
  requirements: string[];
  facts: Fact[];
}

export interface MatchResult {
  score: number;
  verdict: "strong" | "good" | "partial" | "low";
  requirements: RequirementMatch[];
  top: SourceMatch[];
  gaps: string[];
}

export const EVIDENCE_WEIGHT: Record<Evidence, number> = {
  professional: 1,
  built: 0.8,
  listed: 0.4,
};

export const IMPORTANCE_WEIGHT: Record<Importance, number> = { must: 1, nice: 0.5 };

const LEVEL_RANK: Record<Level, number> = { professional: 3, built: 2, listed: 1, gap: 0 };

/** Sources that can be recommended as "look at this first". */
const RANKABLE = new Set(["experience", "project"]);

function bestLevel(facts: Fact[]): Level {
  let best: Level = "gap";
  for (const f of facts) if (LEVEL_RANK[f.evidence] > LEVEL_RANK[best]) best = f.evidence;
  return best;
}

function weight(level: Level): number {
  return level === "gap" ? 0 : EVIDENCE_WEIGHT[level];
}

export function verdictFor(score: number): MatchResult["verdict"] {
  if (score >= 75) return "strong";
  if (score >= 55) return "good";
  if (score >= 35) return "partial";
  return "low";
}

/**
 * Deterministic matching: the same requirements always give the same score,
 * the same ranking and the same gaps. No language model is involved here.
 */
export function matchRequirements(requirements: Requirement[], kb: Knowledge, topN = 3): MatchResult {
  const reqs = dedupe(requirements).slice(0, 20);
  const matches: RequirementMatch[] = [];
  let earned = 0;
  let possible = 0;

  for (const req of reqs) {
    const facts = kb.facts.filter((f) => f.skills.some((t) => req.tags.includes(t)));
    const level = bestLevel(facts);
    const iw = IMPORTANCE_WEIGHT[req.importance];
    possible += iw;
    earned += iw * weight(level);
    const ordered = [...facts].sort((a, b) => LEVEL_RANK[b.evidence] - LEVEL_RANK[a.evidence]);
    matches.push({ label: req.label, importance: req.importance, level, factIds: ordered.map((f) => f.id) });
  }

  const score = possible === 0 ? 0 : Math.round((earned / possible) * 100);

  // Rank experiences and projects by how much of the role they cover.
  const bySource = new Map<string, SourceMatch>();
  reqs.forEach((req, i) => {
    const iw = IMPORTANCE_WEIGHT[req.importance];
    const perSource = new Map<string, Fact[]>();
    for (const f of kb.facts) {
      if (!f.skills.some((t) => req.tags.includes(t))) continue;
      const src = kb.sourceById.get(f.source);
      if (!src || !RANKABLE.has(src.kind)) continue;
      perSource.set(f.source, [...(perSource.get(f.source) ?? []), f]);
    }
    for (const [sourceId, facts] of perSource) {
      const entry =
        bySource.get(sourceId) ??
        ({ source: kb.sourceById.get(sourceId)!, score: 0, requirements: [], facts: [] } as SourceMatch);
      entry.score += iw * weight(bestLevel(facts));
      entry.requirements.push(matches[i].label);
      for (const f of facts) if (!entry.facts.some((x) => x.id === f.id)) entry.facts.push(f);
      bySource.set(sourceId, entry);
    }
  });
  const order = kb.sources.map((s) => s.id);
  const top = [...bySource.values()]
    .sort((a, b) => b.score - a.score || order.indexOf(a.source.id) - order.indexOf(b.source.id))
    .slice(0, topN)
    .map((m) => ({ ...m, score: Math.round(m.score * 100) / 100 }));

  const gaps = matches
    .filter((m) => m.level === "gap")
    .sort((a, b) => IMPORTANCE_WEIGHT[b.importance] - IMPORTANCE_WEIGHT[a.importance])
    .map((m) => m.label);

  return { score, verdict: verdictFor(score), requirements: matches, top, gaps };
}

function dedupe(requirements: Requirement[]): Requirement[] {
  const seen = new Map<string, Requirement>();
  for (const r of requirements) {
    const key = r.label.trim().toLowerCase();
    if (!key) continue;
    const prev = seen.get(key);
    if (!prev) {
      seen.set(key, { ...r, label: r.label.trim(), tags: [...new Set(r.tags)] });
    } else {
      prev.importance = prev.importance === "must" || r.importance === "must" ? "must" : "nice";
      prev.tags = [...new Set([...prev.tags, ...r.tags])];
    }
  }
  return [...seen.values()];
}

/** Human label for a skill tag, for prompts and fallbacks. */
export function skillLabel(tag: SkillTag): string {
  return SKILLS[tag];
}
