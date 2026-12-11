import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useOrganization } from "../api/queries";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { ContactForm } from "../components/ContactForm";
import { DealForm } from "../components/DealForm";
import { ContactList, DealList } from "../components/LinkedLists";
import { OrganizationForm } from "../components/OrganizationForm";
import { QueryState } from "../components/States";
import { NOT_FOUND, recordId } from "../lib/recordId";
import { plural } from "../lib/format";

export function OrganizationPage() {
  const id = recordId(useParams().id);
  const navigate = useNavigate();
  const org = useOrganization(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingContact, setAddingContact] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);

  if (!org.data) return <QueryState error={id === null ? NOT_FOUND : org.error} backTo="/organizations" backLabel="organizations" />;
  const o = org.data;
  const website = o.website ? (/^https?:\/\//.test(o.website) ? o.website : `https://${o.website}`) : null;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="crumb">
            <Link to="/organizations">Organizations</Link>
          </div>
          <h1>{o.name}</h1>
          <div className="h1-sub">
            {[o.industry, plural(o.contacts.length, "contact", "contacts"), plural(o.deals.length, "deal", "deals")]
              .filter(Boolean)
              .join(", ")}
            .
          </div>
        </div>
        <div className="actions">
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
            </div>
            <dl className="details">
              <div>
                <dt>Industry</dt>
                <dd>{o.industry ?? <span className="muted">Not set</span>}</dd>
              </div>
              <div>
                <dt>Website</dt>
                <dd>
                  {website ? (
                    <a href={website} target="_blank" rel="noreferrer">
                      {o.website}
                    </a>
                  ) : (
                    <span className="muted">Not set</span>
                  )}
                </dd>
              </div>
              <div className="wide">
                <dt>Notes</dt>
                <dd className="notes">{o.notes ?? <span className="muted">No notes.</span>}</dd>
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
            <DealList deals={o.deals} show="contact" empty="No deals with this organization yet." />
          </section>
        </div>
        <div className="record-side">
          <section className="panel">
            <div className="panel-head">
              <h2>Contacts</h2>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => setAddingContact(true)}
              >
                + Add contact
              </button>
            </div>
            <ContactList contacts={o.contacts} empty="No contacts here yet." />
          </section>
        </div>
      </div>

      {editing && <OrganizationForm organization={o} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDelete
          kind="organizations"
          id={o.id}
          onClose={() => setDeleting(false)}
          onDeleted={() => navigate("/organizations")}
        />
      )}
      {addingContact && <ContactForm organizationId={o.id} onClose={() => setAddingContact(false)} />}
      {addingDeal && <DealForm defaults={{ organizationId: o.id }} onClose={() => setAddingDeal(false)} />}
    </main>
  );
}
