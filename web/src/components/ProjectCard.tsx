import type { ProjectView } from "../api/types";
import { FactList } from "./Evidence";

const base = import.meta.env.BASE_URL;

function Cover({ project }: { project: ProjectView }) {
  if (project.image) {
    return (
      <picture className="cover">
        <source media="(prefers-color-scheme: dark)" srcSet={`${base}cards/${project.image}-dark.jpg`} />
        <img src={`${base}cards/${project.image}-light.jpg`} alt="" width={1200} height={720} loading="lazy" />
      </picture>
    );
  }
  const initials = project.title
    .split(/[·(]/)[project.kind === "experience" ? 1 : 0]
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <div className={`cover cover-type cover-${project.kind}`} aria-hidden="true">
      <span>{initials}</span>
    </div>
  );
}

export function ProjectCard({ project, rank }: { project: ProjectView; rank: number }) {
  const [role, org] = project.title.split(" · ");
  return (
    <article className="project">
      <div className="cover-wrap">
        <Cover project={project} />
        <span className="rank">#{rank}</span>
      </div>
      <div className="project-body">
        <p className="eyebrow">
          {project.kind === "experience" ? "Experience" : "Project"}
          {project.period ? ` · ${project.period}` : ""}
        </p>
        <h4>
          {org ? (
            <>
              {org} <span className="muted">· {role}</span>
            </>
          ) : (
            project.title
          )}
        </h4>
        {project.why && <p className="why">{project.why}</p>}
        <div className="tags">
          {project.matches.slice(0, 5).map((m) => (
            <span key={m} className="tag">
              {m}
            </span>
          ))}
        </div>
        <FactList facts={project.facts.slice(0, 2)} />
        <div className="project-links">
          {project.url && (
            <a href={project.url} target="_blank" rel="noreferrer">
              {project.id.endsWith("permis") ? "Case study" : "Source"} ↗
            </a>
          )}
          {project.demo && (
            <a href={project.demo} target="_blank" rel="noreferrer">
              Live site ↗
            </a>
          )}
          {!project.url && project.kind === "project" && <span className="muted small">Not public yet</span>}
        </div>
      </div>
    </article>
  );
}
