export const PROFILE = {
  name: "Chouaib Moumni",
  email: "chouaibmoumni10@gmail.com",
  linkedin: "https://www.linkedin.com/in/chouaib-moumni",
  github: "https://github.com/Chouaibmoumnii",
  portfolio: "https://chouaibmoumnii.github.io/portfolio/",
  repo: "https://github.com/Chouaibmoumnii/recruiter-match",
};

/** Sample offers written for this demo, so a visitor can try it without one at hand. */
export const EXAMPLES = [
  {
    label: "Full-stack · React / Node",
    text: `Title: Full-Stack Engineer (React / Node.js)

We are a B2B SaaS startup helping logistics teams plan deliveries. You will own features end to end, from the database to the interface.

Must have:
- 2+ years with React and TypeScript
- Node.js APIs (Express or NestJS) and MongoDB
- Automated tests and CI/CD (GitHub Actions)
- Clear written English

Nice to have:
- Docker
- Experience shipping LLM features
- Kubernetes`,
  },
  {
    label: "Mobile · React Native",
    text: `Title: React Native Developer

Our consumer app helps people book local services. We are looking for a mobile developer to build new flows in our React Native app (Expo) and the API behind them.

Requirements:
- Solid React Native and TypeScript
- Push notifications, deep links, offline-friendly state
- REST APIs in Node.js
- Attention to accessibility and performance
- French and English

Bonus: Flutter, experience with right-to-left languages, Firebase.`,
  },
  {
    label: "AI engineer · LLM",
    text: `Title: AI Engineer (LLM applications)

Join our product team to design and ship features powered by large language models: classification, extraction, recommendations and assistants.

You have:
- Python and production machine learning experience
- Built LLM features with structured outputs and evaluation
- Recommendation systems or ranking
- APIs in FastAPI, deployment with Docker and CI/CD

Nice to have: TensorFlow or PyTorch, MLOps tooling, vector databases, Go.`,
  },
] as const;

export const QUESTIONS = [
  "Has he shipped AI features in production?",
  "What has he built with React Native?",
  "Has he worked with microservices?",
];
