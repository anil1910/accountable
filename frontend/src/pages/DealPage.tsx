import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useDeal } from "../api/queries";
import { ActivityForm } from "../components/ActivityForm";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DealForm } from "../components/DealForm";
import { QueryState } from "../components/States";
import { NOT_FOUND, recordId } from "../lib/recordId";
import { LateTag, StageTag } from "../components/Tags";
import { Timeline } from "../components/Timeline";
import { amount, expected, longDate, percent } from "../lib/format";
import { isLate } from "../lib/status";

export function DealPage() {
  const id = recordId(useParams().id);
  const navigate = useNavigate();
  const deal = useDeal(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);

  if (!deal.data) return <QueryState error={id === null ? NOT_FOUND : deal.error} backTo="/deals" backLabel="deals" />;
  const d = deal.data;
  const late = isLate(d);

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="crumb">
            <Link to="/deals">Deals</Link>
          </div>
          <h1>{d.name}</h1>
          <div className="h1-sub">
            {d.organization ? `With ${d.organization.name}` : "No organization yet"}
            {d.contact ? `, main contact ${d.contact.name}` : ""}.
          </div>
        </div>
        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={() => setLogging(true)}>
            Log activity
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setDeleting(true)}>
            Delete
          </button>
        </div>
      </div>

      <div className="record">
        <div className="record-main">
          <section className="panel">
            <div className="panel-head">
              <h2>Deal</h2>
              <span className="actions">
                {late && <LateTag />}
                <StageTag stage={d.stage} />
              </span>
            </div>
            <div className="bigs" style={{ marginTop: 8 }}>
              <div className="big-figure">
                <div className="k">Value</div>
                <div className="v" data-testid="deal-value">
                  {amount(d.value)}
                  <small>USD</small>
                </div>
              </div>
              <div className="big-figure">
                <div className="k">Probability</div>
                <div className="v" data-testid="deal-probability">
                  {percent(d.probability)}
                </div>
              </div>
              <div className="big-figure">
                <div className="k">Expected</div>
                <div className="v">
                  {amount(expected(d.value, d.probability))}
                  <small>USD</small>
                </div>
              </div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Details</h2>
            </div>
            <dl className="details">
              <div>
                <dt>Organization</dt>
                <dd>
                  {d.organization ? (
                    <Link to={`/organizations/${d.organization.id}`}>{d.organization.name}</Link>
                  ) : (
                    <span className="muted">None</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Main contact</dt>
                <dd>
                  {d.contact ? (
                    <Link to={`/contacts/${d.contact.id}`}>{d.contact.name}</Link>
                  ) : (
                    <span className="muted">None</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Close date</dt>
                <dd className={late ? "mono late-date" : "mono"}>
                  {d.close_date ? longDate(d.close_date) : <span className="muted">Not set</span>}
                </dd>
              </div>
            </dl>
          </section>
        </div>
        <div className="record-side">
          <section className="panel">
            <div className="panel-head">
              <h2>Timeline</h2>
            </div>
            <Timeline
              entries={d.timeline}
              pageDealId={d.id}
              empty="Nothing logged yet. Log a call, email or note."
            />
          </section>
        </div>
      </div>

      {logging && <ActivityForm parent={{ dealId: d.id }} onClose={() => setLogging(false)} />}
      {editing && <DealForm deal={d} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDelete kind="deals" id={d.id} onClose={() => setDeleting(false)} onDeleted={() => navigate("/deals")} />
      )}
    </main>
  );
}
