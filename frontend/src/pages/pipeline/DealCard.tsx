import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Link } from "react-router";
import { LateTag } from "../../components/Tags";
import { amount, expected, longDate, money } from "../../lib/format";
import { isLate } from "../../lib/status";
import { CLOSED_STAGES, type Deal } from "../../types";

/** A card on the board. While it is dragged, its place shows as a drop marker. */
export function SortableDealCard({ deal }: { deal: Deal }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={deal.name}
      data-deal-id={deal.id}
      className={isDragging ? "card-slot" : "card-wrap"}
    >
      <DealCard deal={deal} />
      {isDragging && <span className="slot-label">Drop here</span>}
    </div>
  );
}

export function DealCard({ deal, lifted }: { deal: Deal; lifted?: boolean }) {
  if (CLOSED_STAGES.includes(deal.stage)) {
    return (
      <div className={lifted ? "mini lifted" : "mini"}>
        <Link to={`/deals/${deal.id}`} className="dn" draggable={false}>
          {deal.name}
        </Link>
        <div className="on">{deal.organization_name ?? "No organization"}</div>
        <div className="r">
          <b>{money(deal.value)}</b>
          <span>{longDate(deal.close_date)}</span>
        </div>
      </div>
    );
  }

  const late = isLate(deal);
  return (
    <div className={`card${late ? " late" : ""}${lifted ? " lifted" : ""}`}>
      <div className="top2">
        <div>
          <Link to={`/deals/${deal.id}`} className="dn" draggable={false}>
            {deal.name}
          </Link>
          <div className="on">{deal.organization_name ?? "No organization"}</div>
        </div>
        <span className="prob">{deal.probability}%</span>
      </div>
      <div className="vals">
        <span className="v">{money(deal.value)}</span>
        <span className="e">{amount(expected(deal.value, deal.probability))} USD expected</span>
      </div>
      <div className="ft">
        <span>{deal.contact_name ?? "No main contact"}</span>
        <span className="d">
          {late && <LateTag />} {longDate(deal.close_date) || "No close date"}
        </span>
      </div>
    </div>
  );
}
