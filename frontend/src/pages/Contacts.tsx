import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useContacts } from "../api/queries";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { ContactForm } from "../components/ContactForm";
import { DataTable, RowActions, columnHelper } from "../components/DataTable";
import { EmptyState, QueryState } from "../components/States";
import { StatusTag } from "../components/Tags";
import { plural } from "../lib/format";
import { STATUSES, type Contact, type Status } from "../types";

const col = columnHelper<Contact>();

const FILTERS: { value: Status | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "lead", label: "Leads" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customers" },
];

export function Contacts() {
  const navigate = useNavigate();
  const contacts = useContacts();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Status | "all">("all");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor("name", {
          header: "Name",
          sortFn: "text",
          cell: (info) => (
            <Link className="name" to={`/contacts/${info.row.original.id}`} onClick={(e) => e.stopPropagation()}>
              {info.getValue()}
            </Link>
          ),
        }),
        col.accessor((c) => c.job_title ?? undefined, {
          id: "job_title",
          header: "Job title",
          sortFn: "text",
          sortUndefined: "last",
        }),
        col.accessor((c) => c.organization_name ?? undefined, {
          id: "organization",
          header: "Organization",
          sortFn: "text",
          sortUndefined: "last",
          cell: (info) =>
            info.row.original.organization_id ? (
              <Link to={`/organizations/${info.row.original.organization_id}`} onClick={(e) => e.stopPropagation()}>
                {info.getValue()}
              </Link>
            ) : (
              <span className="muted">None</span>
            ),
        }),
        col.accessor((c) => c.email ?? undefined, {
          id: "email",
          header: "Email",
          sortFn: "text",
          sortUndefined: "last",
          cell: (info) => <span className="muted">{info.getValue()}</span>,
        }),
        col.accessor((c) => c.phone ?? undefined, {
          id: "phone",
          header: "Phone",
          enableSorting: false,
          cell: (info) => <span className="mono muted">{info.getValue()}</span>,
        }),
        col.accessor((c) => STATUSES.indexOf(c.status), {
          id: "status",
          header: "Status",
          sortFn: "basic",
          cell: (info) => <StatusTag status={info.row.original.status} />,
        }),
        col.display({
          id: "actions",
          header: () => <span className="sr-only">Actions</span>,
          cell: (info) => (
            <RowActions
              onEdit={() => setEditing(info.row.original)}
              onDelete={() => setDeleting(info.row.original)}
            />
          ),
        }),
      ]),
    [],
  );

  const list = contacts.data;
  const shown = useMemo(
    () => (list && status !== "all" ? list.filter((c) => c.status === status) : list ?? []),
    [list, status],
  );

  if (!list) return <QueryState error={contacts.error} />;
  const byStatus = (s: Status) => list.filter((c) => c.status === s).length;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Contacts</h1>
          <div className="h1-sub">
            {plural(list.length, "contact", "contacts")}: {plural(byStatus("lead"), "lead", "leads")},{" "}
            {byStatus("qualified")} qualified, {plural(byStatus("customer"), "customer", "customers")}.
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
          + Add contact
        </button>
      </div>
      <section className="panel">
        <div className="toolbar">
          <input
            type="search"
            className="search-input"
            placeholder="Search contacts"
            aria-label="Search contacts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="filters" role="group" aria-label="Filter by status">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={status === f.value}
                onClick={() => setStatus(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <DataTable
          label="Contacts"
          data={shown}
          columns={columns}
          searchable={["name", "job_title", "organization", "email", "phone"]}
          initialSort={[{ id: "name", desc: false }]}
          search={search}
          onSearch={setSearch}
          onRowClick={(c) => navigate(`/contacts/${c.id}`)}
          empty={
            <EmptyState>
              {status === "all" ? "No contacts yet. Add one to start." : "No contacts with this status."}
            </EmptyState>
          }
        />
      </section>
      {adding && <ContactForm onClose={() => setAdding(false)} />}
      {editing && <ContactForm contact={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDelete kind="contacts" id={deleting.id} onClose={() => setDeleting(null)} />}
    </main>
  );
}
