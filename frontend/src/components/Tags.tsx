import type { CSSProperties } from "react";
import { capitalize } from "../lib/format";
import type { Stage, Status } from "../types";

/** Fill and text color for a stage, from tokens.css. */
export function stageColors(stage: Stage): { background: string; color: string } {
  const key = stage.toLowerCase();
  return { background: `var(--stage-${key})`, color: `var(--stage-${key}-text)` };
}

export function StageTag({ stage }: { stage: Stage }) {
  return (
    <span className="stage-tag" style={stageColors(stage) as CSSProperties}>
      {stage}
    </span>
  );
}

export function LateTag() {
  return <span className="tag tag-late">Late</span>;
}

export function StatusTag({ status }: { status: Status }) {
  return <span className={`tag tag-${status}`}>{capitalize(status)}</span>;
}
