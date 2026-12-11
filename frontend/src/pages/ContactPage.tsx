import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useContact } from "../api/queries";
import { ActivityForm } from "../components/ActivityForm";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { ContactForm } from "../components/ContactForm";
import { DealForm } from "../components/DealForm";
import { DealList } from "../components/LinkedLists";
import { QueryState } from "../components/States";
import { NOT_FOUND, recordId } from "../lib/recordId";
import { StatusTag } from "../components/Tags";
import { Timeline } from "../components/Timeline";

export function ContactPage() {
  const id = recordId(useParams().id);
  const navigate = useNavigate();
  const contact = useContact(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);

  if (!contact.data) return <QueryState error={id === null ? NOT_FOUND : contact.error} backTo="/contacts" backLabel="contacts" />;
  const c = contact.data;
  const role = [c.job_title, c.organization?.name].filter(Boolean).join(" at ");

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="crumb">
            <Link to="/contacts">Contacts</Link>
          </div>
          <h1>{c.name}</h1>
          <div className="h1-sub">{role || "No job title or organization yet."}</div>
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
              <h2>Details</h2>
              <StatusTag status={c.status} />
            </div>
            <dl className="details">
              <div>
                <dt>Organization</dt>
                <dd>
                  {c.organization ? (
                    <Link to={`/organizations/${c.organization.id}`}>{c.organization.name}</Link>
                  ) : (
                    <span className="muted">None</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Job title</dt>
                <dd>{c.job_title ?? <span className="muted">Not set</span>}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{c.status.charAt(0).toUpperCase() + c.status.slice(1)}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : <span className="muted">Not set</span>}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd className="mono">{c.phone ?? <span className="muted">Not set</span>}</dd>
              </div>
            </dl>
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Deals</h2>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => setAddingDeal(true)}>
                + Add deal
              </button>
            </div>
            <DealList deals={c.deals} show="organization" empty="Not the main contact on any deal yet." />
          </section>
        </div>
        <div className="record-side">
          <section className="panel">
            <div className="panel-head">
              <h2>Timeline</h2>
              <span className="sub">Including this contact's deals</span>
            </div>
            <Timeline entries={c.timeline} empty="Nothing logged yet. Log a call, email or note." />
          </section>
        </div>
      </div>

      {logging && <ActivityForm parent={{ contactId: c.id }} onClose={() => setLogging(false)} />}
      {editing && <ContactForm contact={c} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDelete
          kind="contacts"
          id={c.id}
          onClose={() => setDeleting(false)}
          onDeleted={() => navigate("/contacts")}
        />
      )}
      {addingDeal && (
        <DealForm
          defaults={{ contactId: c.id, organizationId: c.organization_id }}
          onClose={() => setAddingDeal(false)}
        />
      )}
    </main>
  );
}
