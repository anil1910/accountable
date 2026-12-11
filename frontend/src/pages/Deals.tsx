import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useDeals } from "../api/queries";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable, RowActions, columnHelper } from "../components/DataTable";
import { DealForm } from "../components/DealForm";
import { EmptyState, QueryState } from "../components/States";
import { LateTag, StageTag } from "../components/Tags";
import { longDate, money, percent } from "../lib/format";
import { isLate, todayIso } from "../lib/status";
import { OPEN_STAGES, STAGES, type Deal } from "../types";

const col = columnHelper<Deal>();

export function Deals() {
  const navigate = useNavigate();
  const deals = useDeals();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const today = todayIso();

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor("name", {
          header: "Name",
          sortFn: "text",
          cell: (info) => (
            <Link className="name" to={`/deals/${info.row.original.id}`} onClick={(e) => e.stopPropagation()}>
              {info.getValue()}
            </Link>
          ),
        }),
        col.accessor((d) => d.organization_name ?? undefined, {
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
        col.accessor((d) => d.contact_name ?? undefined, {
          id: "contact",
          header: "Main contact",
          sortFn: "text",
          sortUndefined: "last",
          cell: (info) =>
            info.row.original.contact_id ? (
              <Link to={`/contacts/${info.row.original.contact_id}`} onClick={(e) => e.stopPropagation()}>
                {info.getValue()}
              </Link>
            ) : (
              <span className="muted">None</span>
            ),
        }),
        // Text so search finds it; sorted in pipeline order.
        col.accessor("stage", {
          header: "Stage",
          sortFn: (a, b) => STAGES.indexOf(a.original.stage) - STAGES.indexOf(b.original.stage),
          cell: (info) => <StageTag stage={info.getValue()} />,
        }),
        col.accessor("value", {
          header: "Value",
          sortFn: "basic",
          meta: { numeric: true },
          cell: (info) => <span className="mono">{money(info.getValue())}</span>,
        }),
        col.accessor("probability", {
          header: "Probability",
          sortFn: "basic",
          meta: { numeric: true },
          cell: (info) => <span className="mono">{percent(info.getValue())}</span>,
        }),
        col.accessor((d) => d.close_date ?? undefined, {
          id: "close_date",
          header: "Close date",
          sortFn: "basic",
          sortUndefined: "last",
          cell: (info) => {
            const deal = info.row.original;
            const late = isLate(deal, today);
            return (
              <span className="actions">
                <span className={late ? "mono late-date" : "mono"}>{longDate(deal.close_date)}</span>
                {late && <LateTag />}
              </span>
            );
          },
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
    [today],
  );

  if (!deals.data) return <QueryState error={deals.error} />;
  const list = deals.data;
  const open = list.filter((d) => OPEN_STAGES.includes(d.stage));
  const openValue = open.reduce((sum, d) => sum + d.value, 0);
  const late = open.filter((d) => isLate(d, today)).length;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Deals</h1>
          <div className="h1-sub">
            {list.length === 1 ? "1 deal" : `${list.length} deals`}, {open.length} open worth{" "}
            {money(openValue)}
            {late > 0 && `, ${late} late`}.
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
          + Add deal
        </button>
      </div>
      <section className="panel">
        <div className="toolbar">
          <input
            type="search"
            className="search-input"
            placeholder="Search deals"
            aria-label="Search deals"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <DataTable
          label="Deals"
          data={list}
          columns={columns}
          searchable={["name", "organization", "contact", "stage"]}
          initialSort={[{ id: "stage", desc: false }]}
          search={search}
          onSearch={setSearch}
          onRowClick={(d) => navigate(`/deals/${d.id}`)}
          empty={<EmptyState>No deals yet. Add one to start your pipeline.</EmptyState>}
        />
      </section>
      {adding && <DealForm onClose={() => setAdding(false)} />}
      {editing && <DealForm deal={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDelete kind="deals" id={deleting.id} onClose={() => setDeleting(null)} />}
    </main>
  );
}
