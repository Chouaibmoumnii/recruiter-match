/**
 * Canonical skill tags. The language model may only map a job requirement to
 * tags from this list, so every match can be traced back to a known skill.
 */
export const SKILLS = {
  // Frontend
  react: "React",
  nextjs: "Next.js",
  angular: "Angular",
  typescript: "TypeScript",
  javascript: "JavaScript",
  "html-css": "HTML & CSS",
  tailwind: "Tailwind CSS",
  threejs: "Three.js / React Three Fiber",
  "state-management": "Client state & data fetching (TanStack Query)",
  "ui-design": "UI implementation from design",
  accessibility: "Accessibility",
  "web-performance": "Web performance (Lighthouse)",
  i18n: "Internationalisation (incl. RTL)",
  // Mobile
  "react-native": "React Native",
  expo: "Expo",
  flutter: "Flutter",
  android: "Android (Java)",
  "push-notifications": "Push notifications",
  // Backend
  nodejs: "Node.js",
  express: "Express",
  nestjs: "NestJS",
  python: "Python",
  fastapi: "FastAPI",
  django: "Django",
  flask: "Flask",
  java: "Java",
  "spring-boot": "Spring Boot",
  php: "PHP",
  laravel: "Laravel",
  symfony: "Symfony",
  "rest-api": "REST APIs",
  microservices: "Microservices",
  serverless: "Serverless functions",
  realtime: "Real-time features (chat, live updates)",
  "live-streaming": "Live streaming",
  auth: "Authentication & authorisation (JWT, roles)",
  keycloak: "Keycloak / OAuth 2",
  validation: "Input validation (Zod, DTOs)",
  "cms": "Headless CMS",
  // Data
  mongodb: "MongoDB",
  postgresql: "PostgreSQL",
  mysql: "MySQL",
  sqlite: "SQLite",
  sql: "SQL",
  orm: "ORMs (SQLAlchemy, Mongoose)",
  // AI
  "machine-learning": "Machine learning",
  "recommender-systems": "Recommendation systems",
  "predictive-analytics": "Predictive analytics",
  "content-moderation": "AI content moderation",
  llm: "LLM integration",
  nlp: "NLP",
  tensorflow: "TensorFlow",
  mlops: "MLOps",
  // DevOps & cloud
  docker: "Docker",
  kubernetes: "Kubernetes",
  "ci-cd": "CI/CD",
  "github-actions": "GitHub Actions",
  jenkins: "Jenkins",
  azure: "Microsoft Azure",
  cloudflare: "Cloudflare Workers",
  "static-hosting": "Vercel / Netlify",
  linux: "Linux",
  git: "Git",
  // Quality
  testing: "Automated testing",
  "e2e-testing": "End-to-end testing (Playwright, Cypress)",
  jest: "Jest",
  pytest: "pytest",
  security: "Application security",
  // Web3
  solidity: "Solidity",
  "smart-contracts": "Smart contracts",
  ethereum: "Ethereum / ethers.js / Web3.js",
  ipfs: "IPFS",
  hedera: "Hedera",
  defi: "DeFi & tokenisation",
  // Ways of working
  "product-ownership": "Product ownership / founder",
  "client-delivery": "Client delivery",
  teamwork: "Team projects",
  "english": "English",
  "french": "French",
  "arabic": "Arabic",
  "spanish": "Spanish",
} as const;

export type SkillTag = keyof typeof SKILLS;

export const SKILL_TAGS = Object.keys(SKILLS) as SkillTag[];

export function isSkillTag(value: string): value is SkillTag {
  return Object.prototype.hasOwnProperty.call(SKILLS, value);
}
