import { StageSplitBar } from "../../components/StageSplitBar";
import { amount, weekdayHeading } from "../../lib/format";
import type { Dashboard } from "../../types";

/** Today's date, the three big figures and the open value split by stage. */
export function HeaderPanel({ data }: { data: Dashboard }) {
  const { weekday, day } = weekdayHeading(data.today);
  return (
    <section className="panel" aria-label="Summary">
      <h1 className="day">
        {weekday}, <em>{day}</em>
      </h1>
      <div className="hero">
        <div className="bigs">
          <Figure label="Expected revenue" value={data.expected_revenue} lead />
          <Figure label="Open pipeline" value={data.open_value} />
          <Figure label="Won this month" value={data.won_this_month} />
        </div>
        <StageSplitBar stages={data.open_by_stage} title="Open pipeline by stage · USD" />
      </div>
    </section>
  );
}

function Figure({ label, value, lead }: { label: string; value: number; lead?: boolean }) {
  return (
    <div className={lead ? "big-figure lead" : "big-figure"}>
      <div className="k">{label}</div>
      <div className="v" aria-label={`${label}: ${amount(value)} USD`}>
        {amount(value)}
        <small>USD</small>
      </div>
    </div>
  );
}
