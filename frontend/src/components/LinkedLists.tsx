import { Link } from "react-router";
import { longDate, money } from "../lib/format";
import { isLate } from "../lib/status";
import type { Contact, Deal } from "../types";
import { EmptyState } from "./States";
import { LateTag, StageTag, StatusTag } from "./Tags";

/** Deals linked to an organization or contact. */
export function DealList({
  deals,
  show,
  empty,
}: {
  deals: Deal[];
  /** Which link to show under each deal's name. */
  show: "contact" | "organization";
  empty: string;
}) {
  if (deals.length === 0) return <EmptyState>{empty}</EmptyState>;
  return (
    <ul className="linked" aria-label="Deals">
      {deals.map((deal) => {
        const late = isLate(deal);
        const sub = show === "contact" ? deal.contact_name : deal.organization_name;
        return (
          <li key={deal.id}>
            <div>
              <Link to={`/deals/${deal.id}`} className="name">
                {deal.name}
              </Link>
              <div className="m">{sub ?? (show === "contact" ? "No main contact" : "No organization")}</div>
            </div>
            <div className="right">
              <span className="mono">{money(deal.value)}</span>
              <span className={late ? "mono late-date" : "mono muted"}>{longDate(deal.close_date)}</span>
              {late && <LateTag />}
              <StageTag stage={deal.stage} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Contacts at an organization. */
export function ContactList({ contacts, empty }: { contacts: Contact[]; empty: string }) {
  if (contacts.length === 0) return <EmptyState>{empty}</EmptyState>;
  return (
    <ul className="linked" aria-label="Contacts">
      {contacts.map((contact) => (
        <li key={contact.id}>
          <div>
            <Link to={`/contacts/${contact.id}`} className="name">
              {contact.name}
            </Link>
            <div className="m">{contact.job_title ?? contact.email ?? ""}</div>
          </div>
          <StatusTag status={contact.status} />
        </li>
      ))}
    </ul>
  );
}
