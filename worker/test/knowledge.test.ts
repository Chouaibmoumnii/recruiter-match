import { describe, expect, it } from "vitest";
import raw from "../../knowledge/facts.json";
import { knowledge, loadKnowledge } from "../src/knowledge";

describe("knowledge base", () => {
  it("loads, with every fact tied to a known source and known skills", () => {
    expect(knowledge.facts.length).toBeGreaterThan(40);
    for (const f of knowledge.facts) expect(knowledge.sourceById.has(f.source)).toBe(true);
  });

  it("links every public project to its repository", () => {
    for (const s of knowledge.sources.filter((s) => s.kind === "project" && s.url)) {
      expect(s.url).toMatch(/^https:\/\/github\.com\/Chouaibmoumnii\//);
    }
  });

  it("never links the projects that are not public", () => {
    for (const id of ["poki", "barbera"]) expect(knowledge.sourceById.get(id)?.url).toBeUndefined();
  });

  it("rejects unknown skills, unknown sources and duplicate ids", () => {
    const clone = () => JSON.parse(JSON.stringify(raw));
    const a = clone();
    a.facts[0].skills = ["cobol"];
    expect(() => loadKnowledge(a)).toThrow(/unknown skill/);
    const b = clone();
    b.facts[0].source = "nowhere";
    expect(() => loadKnowledge(b)).toThrow(/unknown source/);
    const c = clone();
    c.facts[1].id = c.facts[0].id;
    expect(() => loadKnowledge(c)).toThrow(/duplicate/);
  });
});

describe("FACTS.md", () => {
  it("lists every fact of facts.json", async () => {
    const { readFileSync } = await import("node:fs");
    const doc = readFileSync(new URL("../../knowledge/FACTS.md", import.meta.url), "utf8");
    for (const f of knowledge.facts) expect(doc).toContain(`\`${f.id}\``);
  });
});
