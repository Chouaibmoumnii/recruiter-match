export type Evidence = "professional" | "built" | "listed";
export type Level = Evidence | "gap";
export type Stage = "reading" | "matching" | "writing";
export type Verdict = "strong" | "good" | "partial" | "low";

export interface FactView {
  id: string;
  text: string;
  evidence: Evidence;
}

export interface RequirementView {
  label: string;
  importance: "must" | "nice";
  level: Level;
  facts: FactView[];
}

export interface ProjectView {
  id: string;
  title: string;
  kind: "experience" | "project" | "education" | "cv";
  period?: string;
  url?: string;
  demo?: string;
  image?: string;
  why: string;
  matches: string[];
  facts: FactView[];
}

export interface MatchResponse {
  role: string;
  score: number;
  verdict: Verdict;
  summary: string;
  requirements: RequirementView[];
  top: ProjectView[];
  gaps: string[];
  generated: boolean;
}

export interface AskResponse {
  answerable: boolean;
  answer: string;
  factIds: string[];
  facts: Array<FactView & { source: string; url?: string }>;
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
