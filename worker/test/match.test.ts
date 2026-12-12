import { describe, expect, it } from "vitest";
import { knowledge } from "../src/knowledge";
import { matchRequirements, verdictFor, type Requirement } from "../src/match";
import { EXTRACTION } from "./fakes";

const reqs = EXTRACTION.requirements as Requirement[];

describe("matchRequirements", () => {
  it("is deterministic", () => {
    expect(matchRequirements(reqs, knowledge)).toEqual(matchRequirements(reqs, knowledge));
  });

  it("grades each requirement by the strongest evidence", () => {
    const r = matchRequirements(reqs, knowledge);
    const level = (label: string) => r.requirements.find((x) => x.label === label)?.level;
    expect(level("React")).toBe("professional");
    expect(level("React Native")).toBe("built");
    expect(level("Kubernetes")).toBe("listed");
    expect(level("Rust")).toBe("gap");
  });

  it("computes the score from importance and evidence weights", () => {
    // must: 5 × 1 (all professional) ; nice: RN 0.5×0.8 + LLM 0.5×0.8 + K8s 0.5×0.4 + Rust 0
    // = (5 + 0.4 + 0.4 + 0.2) / (5 + 2) = 6 / 7 = 85.7 → 86
    const r = matchRequirements(reqs, knowledge);
    expect(r.score).toBe(86);
    expect(r.verdict).toBe("strong");
  });

  it("reports gaps honestly, must-haves first", () => {
    const r = matchRequirements(
      [
        { label: "Rust", importance: "nice", tags: [] },
        { label: "Go", importance: "must", tags: [] },
      ],
      knowledge,
    );
    expect(r.gaps).toEqual(["Go", "Rust"]);
    expect(r.score).toBe(0);
    expect(r.top).toEqual([]);
  });

  it("recommends at most 3 experiences or projects, never the CV list", () => {
    const r = matchRequirements(reqs, knowledge);
    expect(r.top.length).toBe(3);
    for (const m of r.top) expect(["experience", "project"]).toContain(m.source.kind);
    expect(r.top[0].source.id).toBe("millesima");
  });

  it("merges duplicate requirements and keeps the stricter importance", () => {
    const r = matchRequirements(
      [
        { label: "React", importance: "nice", tags: ["react"] },
        { label: " react ", importance: "must", tags: ["nextjs"] },
      ],
      knowledge,
    );
    expect(r.requirements).toHaveLength(1);
    expect(r.requirements[0].importance).toBe("must");
  });

  it("maps scores to verdicts", () => {
    expect([verdictFor(80), verdictFor(60), verdictFor(40), verdictFor(10)]).toEqual(["strong", "good", "partial", "low"]);
  });
});
