import type { Stage } from "../api/types";

const STEPS: Array<{ id: Stage; label: string }> = [
  { id: "reading", label: "Reading the offer" },
  { id: "matching", label: "Matching skills to evidence" },
  { id: "writing", label: "Writing the summary" },
];

export function Stages({ current }: { current: Stage | null }) {
  const index = current ? STEPS.findIndex((s) => s.id === current) : -1;
  return (
    <ol className="stages" aria-live="polite">
      {STEPS.map((s, i) => {
        const state = i < index ? "done" : i === index ? "active" : "todo";
        return (
          <li key={s.id} className={`stage ${state}`}>
            <span className="stage-dot" aria-hidden="true" />
            <span>{s.label}</span>
            <span className="sr-only">{state === "done" ? " — done" : state === "active" ? " — in progress" : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}
