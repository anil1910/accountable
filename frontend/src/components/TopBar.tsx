import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useContacts, useDeals, useOrganizations } from "../api/queries";
import { DealForm } from "./DealForm";

const TABS = [
  { to: "/", label: "Dashboard" },
  { to: "/organizations", label: "Organizations" },
  { to: "/contacts", label: "Contacts" },
  { to: "/deals", label: "Deals" },
  { to: "/pipeline", label: "Pipeline" },
];

export function TopBar() {
  const navigate = useNavigate();
  const [newDeal, setNewDeal] = useState(false);

  return (
    <header className="top">
      <Link to="/" className="brand">
        <span className="logo" aria-hidden="true" />
        Accountable
      </Link>
      <nav className="tabs" aria-label="Sections">
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.to === "/"}>
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <div className="top-right">
        <QuickSearch />
        <button type="button" className="btn btn-primary" onClick={() => setNewDeal(true)}>
          + New deal
        </button>
        <span className="me" title="You">
          JS
        </span>
      </div>
      {newDeal && (
        <DealForm onClose={() => setNewDeal(false)} onSaved={(deal) => navigate(`/deals/${deal.id}`)} />
      )}
    </header>
  );
}

const MAX_RESULTS = 8;

/** Finds organizations, contacts and deals by name from anywhere. */
function QuickSearch() {
  const [text, setText] = useState("");
  const organizations = useOrganizations();
  const contacts = useContacts();
  const deals = useDeals();

  const query = text.trim().toLowerCase();
  const results = query
    ? [
        ...(organizations.data ?? []).map((o) => ({ kind: "Organization", to: `/organizations/${o.id}`, name: o.name })),
        ...(contacts.data ?? []).map((c) => ({ kind: "Contact", to: `/contacts/${c.id}`, name: c.name })),
        ...(deals.data ?? []).map((d) => ({ kind: "Deal", to: `/deals/${d.id}`, name: d.name })),
      ]
        .filter((r) => r.name.toLowerCase().includes(query))
        .slice(0, MAX_RESULTS)
    : [];

  return (
    <div className="quick-search">
      <input
        type="search"
        placeholder="Search"
        aria-label="Search everything"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setText("")}
      />
      {query && (
        <ul className="quick-results" aria-label="Search results">
          {results.length === 0 ? (
            <li className="none">No matches.</li>
          ) : (
            results.map((r) => (
              <li key={r.to}>
                <Link to={r.to} onClick={() => setText("")}>
                  <span>{r.name}</span>
                  <span className="kind">{r.kind}</span>
                </Link>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
