import type { CSSProperties } from "react";
import { Link } from "react-router";
import { stageColors } from "../../components/Tags";
import { describeEntry } from "../../lib/describe";
import { ago } from "../../lib/format";
import type { TimelineEntry } from "../../types";

const TYPE_COLOR = { call: "var(--cerulean)", email: "var(--marigold)", note: "var(--sea-mist)" };

/** The last 10 things that happened, across all contacts and deals. */
export function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  return (
    <section className="panel" aria-label="Recent activity">
      <div className="panel-head">
        <h2>Recent activity</h2>
        <span className="sub">All contacts and deals</span>
      </div>
      {entries.length === 0 ? (
        <p className="empty">Nothing has happened yet. Log a call, email or note on a contact or deal.</p>
      ) : (
        <ol className="timeline">
          {entries.map((e) => {
            const dot = e.kind === "stage_change" ? stageColors(e.to_stage).background : TYPE_COLOR[e.type];
            const { title, sub } = describeEntry(e);
            const link = e.deal_id ? `/deals/${e.deal_id}` : `/contacts/${e.kind === "activity" ? e.contact_id : ""}`;
            return (
              <li key={`${e.kind}${e.id}`} className="event" style={{ "--dot": dot } as CSSProperties}>
                <div className="event-head">
                  <Link to={link} className="event-title">
                    {title}
                  </Link>
                  <span className="w">{ago(e.at)}</span>
                </div>
                <div className="m one-line" title={sub}>
                  {sub}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
