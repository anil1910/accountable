import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useOrganizations } from "../api/queries";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable, RowActions, columnHelper } from "../components/DataTable";
import { OrganizationForm } from "../components/OrganizationForm";
import { EmptyState, QueryState } from "../components/States";
import type { Organization } from "../types";

const col = columnHelper<Organization>();

export function Organizations() {
  const navigate = useNavigate();
  const organizations = useOrganizations();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor("name", {
          header: "Name",
          sortFn: "text",
          cell: (info) => (
            <Link className="name" to={`/organizations/${info.row.original.id}`} onClick={(e) => e.stopPropagation()}>
              {info.getValue()}
            </Link>
          ),
        }),
        col.accessor((o) => o.industry ?? undefined, {
          id: "industry",
          header: "Industry",
          sortFn: "text",
          sortUndefined: "last",
        }),
        col.accessor((o) => o.website ?? undefined, {
          id: "website",
          header: "Website",
          sortFn: "text",
          sortUndefined: "last",
          cell: (info) => <span className="muted">{info.getValue()}</span>,
        }),
        col.accessor((o) => o.contact_count ?? 0, {
          id: "contacts",
          header: "Contacts",
          sortFn: "basic",
          meta: { numeric: true },
          cell: (info) => <span className="mono">{info.getValue()}</span>,
        }),
        col.accessor((o) => o.deal_count ?? 0, {
          id: "deals",
          header: "Deals",
          sortFn: "basic",
          meta: { numeric: true },
          cell: (info) => <span className="mono">{info.getValue()}</span>,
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

  if (!organizations.data) return <QueryState error={organizations.error} />;
  const list = organizations.data;
  const industries = new Set(list.map((o) => o.industry).filter(Boolean)).size;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Organizations</h1>
          <div className="h1-sub">
            {list.length === 1 ? "1 organization" : `${list.length} organizations`}
            {industries > 0 && ` across ${industries === 1 ? "1 industry" : `${industries} industries`}`}.
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
          + Add organization
        </button>
      </div>
      <section className="panel">
        <div className="toolbar">
          <input
            type="search"
            className="search-input"
            placeholder="Search organizations"
            aria-label="Search organizations"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <DataTable
          label="Organizations"
          data={list}
          columns={columns}
          searchable={["name", "industry", "website"]}
          initialSort={[{ id: "name", desc: false }]}
          search={search}
          onSearch={setSearch}
          onRowClick={(o) => navigate(`/organizations/${o.id}`)}
          empty={<EmptyState>No organizations yet. Add one to start.</EmptyState>}
        />
      </section>
      {adding && <OrganizationForm onClose={() => setAdding(false)} />}
      {editing && <OrganizationForm organization={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDelete kind="organizations" id={deleting.id} onClose={() => setDeleting(null)} />}
    </main>
  );
}
