import { useCallback, useRef, useState } from "react";
import { match } from "../api/client";
import { ApiError, type MatchResponse, type Stage } from "../api/types";

export type MatchState =
  | { status: "idle" }
  | { status: "loading"; stage: Stage | null }
  | { status: "success"; data: MatchResponse }
  | { status: "error"; code: string; message: string };

export function useMatch() {
  const [state, setState] = useState<MatchState>({ status: "idle" });
  const controller = useRef<AbortController | null>(null);

  const run = useCallback(async (job: string) => {
    controller.current?.abort();
    const ctl = new AbortController();
    controller.current = ctl;
    setState({ status: "loading", stage: null });
    try {
      const data = await match(job.trim(), (stage) => setState({ status: "loading", stage }), ctl.signal);
      if (!ctl.signal.aborted) setState({ status: "success", data });
    } catch (err) {
      if (ctl.signal.aborted) return;
      if (err instanceof ApiError) setState({ status: "error", code: err.code, message: err.message });
      else setState({ status: "error", code: "unknown", message: "Something went wrong. Please try again." });
    }
  }, []);

  const reset = useCallback(() => {
    controller.current?.abort();
    setState({ status: "idle" });
  }, []);

  return { state, run, reset };
}
