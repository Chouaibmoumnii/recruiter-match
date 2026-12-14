import { useId } from "react";
import { EXAMPLES } from "../content";

export const JOB_MIN = 200;
export const JOB_MAX = 12_000;

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  busy: boolean;
}

export function JobForm({ value, onChange, onSubmit, busy }: Props) {
  const id = useId();
  const length = value.trim().length;
  const tooShort = length > 0 && length < JOB_MIN;
  const tooLong = length > JOB_MAX;
  const canSubmit = !busy && length >= JOB_MIN && !tooLong;

  return (
    <form
      className="job-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
    >
      <label htmlFor={id} className="sr-only">
        Job description
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && canSubmit) onSubmit();
        }}
        placeholder="Paste a job description…"
        rows={9}
        aria-describedby={`${id}-hint`}
        disabled={busy}
      />
      <div className="form-row">
        <div className="examples" role="group" aria-label="Try an example">
          <span className="muted small">Try:</span>
          {EXAMPLES.map((ex) => (
            <button key={ex.label} type="button" className="chip-button" onClick={() => onChange(ex.text)} disabled={busy}>
              {ex.label}
            </button>
          ))}
        </div>
        <button type="submit" className="btn primary" disabled={!canSubmit}>
          {busy ? "Matching…" : "Match me"} <span aria-hidden="true">→</span>
        </button>
      </div>
      <p id={`${id}-hint`} className={`small ${tooShort || tooLong ? "warn" : "muted"}`}>
        {tooShort
          ? `A bit short — paste the full offer (${length}/${JOB_MIN} characters).`
          : tooLong
            ? `Too long — ${length.toLocaleString("en")} of ${JOB_MAX.toLocaleString("en")} characters.`
            : "Nothing is stored. Please don't paste confidential information. · ⌘/Ctrl + Enter"}
      </p>
    </form>
  );
}
