import { Link } from "react-router";
import { DoneCheckbox } from "../../components/DoneCheckbox";
import { dueLabel } from "../../lib/status";
import type { ActivityEntry } from "../../types";

/** Follow-ups not yet done: overdue ones, then the next 7 days. Tick to mark done. */
export function FollowUps({ overdue, upcoming }: { overdue: ActivityEntry[]; upcoming: ActivityEntry[] }) {
  return (
    <section className="panel" aria-label="Follow-ups">
      <div className="panel-head">
        <h2>Follow-ups</h2>
        <span className="sub">Tick to mark done</span>
      </div>
      <Group title="Overdue" items={overdue} alert empty="Nothing overdue." />
      <Group title="Next 7 days" items={upcoming} empty="Nothing due this week." />
    </section>
  );
}

function Group({
  title,
  items,
  alert,
  empty,
}: {
  title: string;
  items: ActivityEntry[];
  alert?: boolean;
  empty: string;
}) {
  return (
    <div>
      <div className="fu-head">
        {title}
        <span className={alert && items.length ? "count alert" : "count"}>{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="sub" style={{ padding: "6px 0" }}>
          {empty}
        </p>
      ) : (
        <ul className="fu-list" aria-label={title}>
          {items.map((item) => (
            <FollowUp key={item.id} item={item} overdue={!!alert} />
          ))}
        </ul>
      )}
    </div>
  );
}

function FollowUp({ item, overdue }: { item: ActivityEntry; overdue: boolean }) {
  const link = item.deal_id ? `/deals/${item.deal_id}` : `/contacts/${item.contact_id}`;
  const about = [item.deal_name ?? item.contact_name, item.organization_name].filter(Boolean).join(" · ");
  return (
    <li className="fu">
      <DoneCheckbox entry={item} className="chk" label={`Mark done: ${item.description}`} />
      <div>
        <Link to={link}>{item.description}</Link>
        <div className="m one-line" title={about}>
          {about}
        </div>
      </div>
      <span className={overdue ? "when overdue" : "when"}>{dueLabel(item.follow_up_date!)}</span>
    </li>
  );
}
