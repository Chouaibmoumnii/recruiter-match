import type { Verdict } from "../api/types";

export const VERDICT_LABEL: Record<Verdict, string> = {
  strong: "Strong fit",
  good: "Good fit",
  partial: "Partial fit",
  low: "Low fit",
};

export function ScoreRing({ score, verdict }: { score: number; verdict: Verdict }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(100, score)) / 100);
  return (
    <div className={`ring ring-${verdict}`} role="img" aria-label={`Match score ${score} percent, ${VERDICT_LABEL[verdict]}`}>
      <svg viewBox="0 0 128 128" width="128" height="128" aria-hidden="true">
        <circle cx="64" cy="64" r={r} className="ring-track" />
        <circle
          cx="64"
          cy="64"
          r={r}
          className="ring-value"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ ["--ring-from" as string]: String(c) }}
          transform="rotate(-90 64 64)"
        />
      </svg>
      <div className="ring-label" aria-hidden="true">
        <strong>{score}%</strong>
        <span>{VERDICT_LABEL[verdict]}</span>
      </div>
    </div>
  );
}
