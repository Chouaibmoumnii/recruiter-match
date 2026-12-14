import type { Level, RequirementView } from "../api/types";
import { FactList, LevelBadge, LEVEL_LABEL } from "./Evidence";

const ORDER: Level[] = ["professional", "built", "listed", "gap"];

export function RequirementList({ requirements }: { requirements: RequirementView[] }) {
  const counts = ORDER.map((l) => [l, requirements.filter((r) => r.level === l).length] as const).filter(([, n]) => n > 0);
  const sorted = [...requirements].sort(
    (a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level) || (a.importance === b.importance ? 0 : a.importance === "must" ? -1 : 1),
  );
  return (
    <section className="panel" aria-labelledby="req-title">
      <div className="panel-head">
        <h3 id="req-title">What the role asks for</h3>
        <p className="legend small muted">
          {counts.map(([l, n]) => (
            <span key={l}>
              <i className={`dot dot-${l}`} aria-hidden="true" /> {n} {LEVEL_LABEL[l].toLowerCase()}
            </span>
          ))}
        </p>
      </div>
      <ul className="reqs">
        {sorted.map((r) => (
          <li key={r.label}>
            <details className={`req req-${r.level}`}>
              <summary>
                <span className="req-label">
                  {r.label}
                  {r.importance === "nice" && <span className="muted small"> · nice to have</span>}
                </span>
                <LevelBadge level={r.level} />
              </summary>
              {r.facts.length ? <FactList facts={r.facts} /> : <p className="small muted">No evidence in Chouaib's documented work yet.</p>}
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
