import { useEffect, useRef, useState } from "react";
import { apiConfigured } from "./api/client";
import { AskPanel } from "./components/AskPanel";
import { JobForm } from "./components/JobForm";
import { Results } from "./components/Results";
import { Stages } from "./components/Stages";
import { PROFILE } from "./content";
import { useMatch } from "./hooks/useMatch";

export function App() {
  const [job, setJob] = useState("");
  const { state, run } = useMatch();
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const busy = state.status === "loading";

  useEffect(() => {
    if (state.status === "success") {
      resultHeading.current?.focus({ preventScroll: true });
      resultHeading.current?.closest(".results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [state.status]);

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <div className="wrap">
          <a className="brand" href={PROFILE.portfolio}>
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={24} height={24} />
            Chouaib Moumni
          </a>
          <nav aria-label="Links">
            <a href={PROFILE.portfolio}>Portfolio</a>
            <a href={PROFILE.github}>GitHub</a>
            <a href={`mailto:${PROFILE.email}`}>Email</a>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <div className="wrap narrow">
            <p className="eyebrow">Recruiter Match</p>
            <h1>How well do I fit your role?</h1>
            <p className="lead">
              Paste a job description. In about ten seconds you get a match score, the three projects to look at first — with the evidence — and
              my gaps, stated plainly.
            </p>
            {!apiConfigured && import.meta.env.PROD && (
              <p className="notice" role="status">
                The live AI is being set up — check back shortly.
              </p>
            )}
            <JobForm value={job} onChange={setJob} onSubmit={() => run(job)} busy={busy} />
            {busy && <Stages current={state.stage} />}
            {state.status === "error" && (
              <div className={`alert alert-${state.code}`} role="alert">
                <strong>{state.code === "not_a_job" ? "That doesn't look like a job description." : "Couldn't run the match."}</strong>
                <span>{state.message}</span>
                {state.code !== "not_a_job" && state.code !== "not_configured" && (
                  <button className="btn small-btn" type="button" onClick={() => run(job)}>
                    Try again
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {state.status === "success" && (
          <div className="wrap">
            <Results data={state.data} ref={resultHeading} />
          </div>
        )}

        <div className="wrap narrow">
          <AskPanel />
        </div>

        <section className="how">
          <div className="wrap">
            <h2 className="section-title">How it works</h2>
            <ol className="how-grid">
              <li>
                <strong>The AI reads the offer</strong>
                <span>It lists the requirements and maps each one to a fixed catalogue of skills. It cannot invent new ones.</span>
              </li>
              <li>
                <strong>Code computes the score</strong>
                <span>Each requirement is matched to validated facts about my work, weighted by evidence: professional, built, or only on my CV.</span>
              </li>
              <li>
                <strong>Every claim is cited</strong>
                <span>The summary may only cite facts it was given. Anything else is rejected and replaced by plain template text.</span>
              </li>
            </ol>
            <p className="muted small">
              Offers are never stored or logged. <a href={PROFILE.repo}>Source code and tests on GitHub ↗</a>
            </p>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <span>© 2026 Chouaib Moumni</span>
          <span>
            <a href={PROFILE.linkedin}>LinkedIn</a> · <a href={PROFILE.portfolio}>Portfolio</a>
          </span>
        </div>
      </footer>
    </>
  );
}
