import type { StageFigures } from "../types";
import { moneyShort } from "../lib/format";
import { stageColors } from "./Tags";

/** Open value split by stage: one colored segment per stage, sized by value. */
export function StageSplitBar({ stages, title }: { stages: StageFigures[]; title: string }) {
  const total = stages.reduce((sum, s) => sum + s.value, 0);
  const deals = stages.reduce((sum, s) => sum + s.count, 0);
  // Every stage keeps a sliver, so an empty stage still shows its label.
  const grow = (value: number) => Math.max(value / (total || 1), 0.06);
  return (
    <div className="stage-split">
      <div className="k">
        <span>{title}</span>
        <span className="mono">{deals === 1 ? "1 deal" : `${deals} deals`}</span>
      </div>
      <div className="seg" aria-hidden="true">
        {stages.map((s) => (
          <span key={s.stage} style={{ flexGrow: grow(s.value), background: stageColors(s.stage).background }} />
        ))}
      </div>
      <div className="seg-labels">
        {stages.map((s) => (
          <div key={s.stage} style={{ flexGrow: grow(s.value), flexBasis: 0 }}>
            {s.stage}
            <b>{moneyShort(s.value)}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
