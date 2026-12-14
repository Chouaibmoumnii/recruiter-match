import { describe, expect, it } from "vitest";
import { knowledge } from "../src/knowledge";
import { matchRequirements, type Requirement } from "../src/match";
import { parseAnswer, parseExtraction, parseWriting, UNANSWERABLE } from "../src/validate";
import { EXTRACTION } from "./fakes";

const result = matchRequirements(EXTRACTION.requirements as Requirement[], knowledge);

describe("parseExtraction", () => {
  it("drops unknown tags and empty labels, clips long labels", () => {
    const e = parseExtraction({
      isJobDescription: true,
      role: "Dev",
      requirements: [
        { label: "React", importance: "must", tags: ["react", "made-up"] },
        { label: "", importance: "must", tags: ["react"] },
        { label: "x".repeat(200), importance: "weird", tags: [] },
      ],
    });
    expect(e.requirements).toHaveLength(2);
    expect(e.requirements[0].tags).toEqual(["react"]);
    expect(e.requirements[1].label).toHaveLength(60);
    expect(e.requirements[1].importance).toBe("must");
  });

  it("survives garbage", () => {
    expect(parseExtraction(null).requirements).toEqual([]);
  });
});

describe("parseWriting", () => {
  const top = result.top[0];
  const ownFact = top.facts[0].id;
  const foreignFact = knowledge.facts.find((f) => !result.top.some((t) => t.facts.some((x) => x.id === f.id)))!.id;

  it("keeps model text that only cites facts it was given", () => {
    const w = parseWriting(
      {
        summary: "Professional MERN experience and shipped AI features.",
        summaryFactIds: [ownFact],
        projects: [{ sourceId: top.source.id, why: "Built the same stack in production.", factIds: [ownFact] }],
      },
      result,
    );
    expect(w.generated).toBe(true);
    expect(w.projects[0].generated).toBe(true);
  });

  it("falls back to the template when a citation is not among the given facts", () => {
    const w = parseWriting(
      {
        summary: "He is an expert in everything you need.",
        summaryFactIds: ["invented-fact"],
        projects: [{ sourceId: top.source.id, why: "Some unrelated claim about it.", factIds: [foreignFact] }],
      },
      result,
    );
    expect(w.generated).toBe(false);
    expect(w.projects[0].generated).toBe(false);
    expect(w.summary).toMatch(/^Hands-on experience with/);
  });
});

describe("parseAnswer", () => {
  it("accepts answers citing known facts", () => {
    const a = parseAnswer({ answerable: true, answer: "Yes, at Millesima.", factIds: ["mil-mern"] }, knowledge);
    expect(a).toEqual({ answerable: true, answer: "Yes, at Millesima.", factIds: ["mil-mern"] });
  });

  it("refuses answers without valid citations", () => {
    for (const raw of [
      { answerable: true, answer: "Yes.", factIds: [] },
      { answerable: true, answer: "Yes.", factIds: ["nope"] },
      { answerable: false, answer: "Maybe.", factIds: ["mil-mern"] },
    ]) {
      expect(parseAnswer(raw, knowledge)).toEqual({ answerable: false, answer: UNANSWERABLE, factIds: [] });
    }
  });
});

describe("model output clean-up", async () => {
  const { stripInlineIds, parseExtraction } = await import("../src/validate");
  const { extractRequest } = await import("../src/prompts");

  it("removes inline fact ids the model sometimes writes", () => {
    expect(stripInlineIds("Built an AI module [mil-reco, mil-predict]. Also moderation [mil-moderation].")).toBe(
      "Built an AI module. Also moderation.",
    );
    expect(stripInlineIds("Uses React [and more]")).toBe("Uses React [and more]");
  });

  it("accepts tags whatever their case and drops unknown ones", () => {
    const ex = parseExtraction({ requirements: [{ label: "React", importance: "must", tags: [" React ", "cobol"] }] });
    expect(ex.requirements[0].tags).toEqual(["react"]);
  });

  it("keeps the extraction schema small enough for Gemini (no large enum)", () => {
    const enums: number[] = [];
    JSON.stringify(extractRequest("x").schema, (_k, v) => {
      if (v && Array.isArray(v.enum)) enums.push(v.enum.length);
      return v;
    });
    expect(Math.max(0, ...enums)).toBeLessThanOrEqual(10);
  });
});
