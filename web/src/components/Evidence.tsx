import type { FactView, Level } from "../api/types";

export const LEVEL_LABEL: Record<Level, string> = {
  professional: "Professional",
  built: "Built",
  listed: "On CV",
  gap: "Gap",
};

export const LEVEL_HELP: Record<Level, string> = {
  professional: "Used in a paid role",
  built: "Built in a project",
  listed: "Listed on the CV, no public project",
  gap: "No evidence yet",
};

export function LevelBadge({ level }: { level: Level }) {
  return (
    <span className={`level level-${level}`} title={LEVEL_HELP[level]}>
      {LEVEL_LABEL[level]}
    </span>
  );
}

export function FactList({ facts }: { facts: FactView[] }) {
  if (facts.length === 0) return null;
  return (
    <ul className="facts">
      {facts.map((f) => (
        <li key={f.id}>
          <LevelBadge level={f.evidence} />
          <span>{f.text}</span>
        </li>
      ))}
    </ul>
  );
}
