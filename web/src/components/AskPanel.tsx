import { useId, useRef, useState } from "react";
import { ask } from "../api/client";
import { ApiError, type AskResponse } from "../api/types";
import { QUESTIONS } from "../content";
import { LevelBadge } from "./Evidence";

const RANK = { professional: 3, built: 2, listed: 1 } as const;

/** One line per source, with the strongest evidence cited from it. */
function bySource(facts: AskResponse["facts"]): AskResponse["facts"] {
  const best = new Map<string, AskResponse["facts"][number]>();
  for (const f of facts) {
    const seen = best.get(f.source);
    if (!seen || RANK[f.evidence] > RANK[seen.evidence]) best.set(f.source, f);
  }
  return [...best.values()];
}

interface Turn {
  question: string;
  answer?: AskResponse;
  error?: string;
}

export function AskPanel() {
  const id = useId();
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);

  async function submit(q: string) {
    const text = q.trim();
    if (text.length < 3 || busy) return;
    controller.current?.abort();
    controller.current = new AbortController();
    setBusy(true);
    setQuestion("");
    setTurns((t) => [...t, { question: text }]);
    try {
      const answer = await ask(text, controller.current.signal);
      setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, answer } : turn)));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
      setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, error: message } : turn)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="ask" className="panel ask" aria-labelledby={`${id}-title`}>
      <div className="panel-head">
        <h2 id={`${id}-title`} className="panel-title">Ask about my work</h2>
        <p className="small muted">Answers come only from documented facts, with sources. No evidence, no answer.</p>
      </div>

      {turns.length > 0 && (
        <ol className="turns" aria-live="polite">
          {turns.map((t, i) => (
            <li key={i}>
              <p className="q">{t.question}</p>
              {!t.answer && !t.error && <p className="a muted typing">Looking through the evidence…</p>}
              {t.error && <p className="a warn">{t.error}</p>}
              {t.answer && (
                <div className="a">
                  <p>{t.answer.answer}</p>
                  {t.answer.facts.length > 0 && (
                    <ul className="sources">
                      {bySource(t.answer.facts).map((f) => (
                        <li key={f.source}>
                          <LevelBadge level={f.evidence} />
                          {f.url ? (
                            <a href={f.url} target="_blank" rel="noreferrer">
                              {f.source} ↗
                            </a>
                          ) : (
                            <span>{f.source}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      <div className="suggestions" role="group" aria-label="Suggested questions">
        {QUESTIONS.map((q) => (
          <button key={q} type="button" className="chip-button" onClick={() => submit(q)} disabled={busy}>
            {q}
          </button>
        ))}
      </div>
      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(question);
        }}
      >
        <label htmlFor={`${id}-q`} className="sr-only">
          Your question
        </label>
        <input
          id={`${id}-q`}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={500}
          placeholder="e.g. Has he deployed to Azure?"
          disabled={busy}
          autoComplete="off"
        />
        <button className="btn primary" type="submit" disabled={busy || question.trim().length < 3}>
          Ask
        </button>
      </form>
    </section>
  );
}
