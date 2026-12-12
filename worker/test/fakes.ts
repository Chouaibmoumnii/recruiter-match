import type { JsonRequest, LlmProvider } from "../src/llm/provider";

/** Routes each prompt to a canned answer, and records what the model was asked. */
export class FakeLlm implements LlmProvider {
  readonly name = "fake";
  calls: JsonRequest[] = [];
  constructor(
    private readonly answers: {
      extract?: unknown | (() => unknown);
      write?: unknown | (() => unknown);
      ask?: unknown | (() => unknown);
    },
  ) {}
  async generateJson(req: JsonRequest): Promise<unknown> {
    this.calls.push(req);
    const key = req.user.startsWith("<job>") ? "extract" : req.user.startsWith("<question>") ? "ask" : "write";
    const a = this.answers[key];
    return typeof a === "function" ? (a as () => unknown)() : a;
  }
}

export const JOB = `Senior Full-Stack Engineer (React / Node.js). We build a B2B SaaS. You will own features end to end:
React and TypeScript on the front end, Node.js and MongoDB on the back end, CI/CD with GitHub Actions.
Nice to have: React Native, experience shipping LLM features, Kubernetes. Remote-friendly team in Paris.`;

export const EXTRACTION = {
  isJobDescription: true,
  role: "Senior Full-Stack Engineer",
  requirements: [
    { label: "React", importance: "must", tags: ["react"] },
    { label: "TypeScript", importance: "must", tags: ["typescript"] },
    { label: "Node.js", importance: "must", tags: ["nodejs"] },
    { label: "MongoDB", importance: "must", tags: ["mongodb"] },
    { label: "CI/CD with GitHub Actions", importance: "must", tags: ["ci-cd", "github-actions"] },
    { label: "React Native", importance: "nice", tags: ["react-native"] },
    { label: "LLM features", importance: "nice", tags: ["llm"] },
    { label: "Kubernetes", importance: "nice", tags: ["kubernetes"] },
    { label: "Rust", importance: "nice", tags: [] },
  ],
};
