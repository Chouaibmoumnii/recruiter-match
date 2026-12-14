/**
 * Local development only (`npm run dev:mock`): runs the real matching code from
 * the Worker with a keyword-based stand-in for the language model. Never shipped:
 * the import is only reachable when VITE_API_URL is "mock".
 */
import type { JsonRequest, LlmProvider } from "../../../worker/src/llm/provider";
import { knowledge } from "../../../worker/src/knowledge";
import { runAsk, runMatch } from "../../../worker/src/service";
import { SKILL_TAGS, SKILLS } from "../../../worker/src/skills";
import type { AskResponse, MatchResponse, Stage } from "./types";

const ALIASES: Record<string, string[]> = {
  "ci-cd": ["ci/cd", "continuous integration", "pipeline"],
  "react-native": ["react native"],
  nodejs: ["node.js", "node"],
  llm: ["llm", "gpt", "gemini", "openai", "large language"],
  kubernetes: ["kubernetes", "k8s"],
  "github-actions": ["github actions"],
  "machine-learning": ["machine learning", "ml "],
};

function tagsIn(text: string): string[] {
  const t = text.toLowerCase();
  return SKILL_TAGS.filter((tag) => {
    const words = ALIASES[tag] ?? [SKILLS[tag].toLowerCase().split(/[ (/]/)[0], tag];
    return words.some((w) => w.length > 2 && t.includes(w));
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

class KeywordLlm implements LlmProvider {
  readonly name = "mock";
  async generateJson(req: JsonRequest): Promise<unknown> {
    await wait(700);
    if (req.user.startsWith("<job>")) {
      const tags = tagsIn(req.user).slice(0, 12);
      return {
        isJobDescription: tags.length > 0,
        role: /title:\s*(.+)/i.exec(req.user)?.[1] ?? "Software Engineer",
        requirements: tags.map((tag, i) => ({ label: SKILLS[tag as keyof typeof SKILLS], importance: i < 6 ? "must" : "nice", tags: [tag] })),
      };
    }
    if (req.user.startsWith("<question>")) {
      const tags = tagsIn(req.user);
      const fact = knowledge.facts.find((f) => f.skills.some((s) => tags.includes(s)));
      return fact ? { answerable: true, answer: fact.text, factIds: [fact.id] } : { answerable: false, answer: "", factIds: [] };
    }
    return {}; // write-up: fall back to the template text
  }
}

export async function mockMatch(job: string, onStage: (s: Stage) => void, signal?: AbortSignal): Promise<MatchResponse> {
  return (await runMatch(job, new KeywordLlm(), knowledge, onStage, signal)) as MatchResponse;
}

export async function mockAsk(question: string): Promise<AskResponse> {
  return (await runAsk(question, new KeywordLlm(), knowledge)) as AskResponse;
}
