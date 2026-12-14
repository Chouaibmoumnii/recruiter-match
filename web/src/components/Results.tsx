import { forwardRef } from "react";
import type { MatchResponse } from "../api/types";
import { PROFILE } from "../content";
import { ProjectCard } from "./ProjectCard";
import { RequirementList } from "./RequirementList";
import { ScoreRing } from "./ScoreRing";

function mailto(role: string): string {
  const subject = `About your ${role} role`;
  const body = `Hi Chouaib,\n\nI ran our ${role} offer through Recruiter Match and would like to talk.\n\n`;
  return `mailto:${PROFILE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export const Results = forwardRef<HTMLHeadingElement, { data: MatchResponse }>(function Results({ data }, headingRef) {
  return (
    <div className="results">
      <section className="summary panel">
        <ScoreRing score={data.score} verdict={data.verdict} />
        <div className="summary-text">
          <p className="eyebrow">Match for</p>
          <h2 ref={headingRef} tabIndex={-1}>
            {data.role}
          </h2>
          <p className="lead">{data.summary}</p>
          <p className="small muted">
            {data.generated ? "Written by AI from cited facts only." : "Summary built from the matched facts."} Score computed by code, not by the AI.
          </p>
          <div className="actions">
            <a className="btn primary" href={mailto(data.role)}>
              Email me about this role
            </a>
            <a className="btn" href="#ask">
              Ask a question
            </a>
          </div>
        </div>
      </section>

      {data.top.length > 0 && (
        <section aria-labelledby="top-title">
          <h3 id="top-title" className="section-title">
            Look at these first
          </h3>
          <div className="projects">
            {data.top.map((p, i) => (
              <ProjectCard key={p.id} project={p} rank={i + 1} />
            ))}
          </div>
        </section>
      )}

      <div className="split">
        <RequirementList requirements={data.requirements} />
        <section className="panel" aria-labelledby="gaps-title">
          <h3 id="gaps-title">Where I'd be learning</h3>
          {data.gaps.length ? (
            <>
              <ul className="gaps">
                {data.gaps.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
              <p className="small muted">No documented evidence for these yet — said plainly rather than glossed over.</p>
            </>
          ) : (
            <p className="muted">Every requirement has at least some evidence.</p>
          )}
        </section>
      </div>
    </div>
  );
});
