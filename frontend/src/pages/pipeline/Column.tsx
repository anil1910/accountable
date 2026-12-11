import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { CSSProperties } from "react";
import { stageColors } from "../../components/Tags";
import { amount } from "../../lib/format";
import { columnFigures } from "../../lib/pipeline";
import { CLOSED_STAGES, type Deal, type Stage } from "../../types";
import { SortableDealCard } from "./DealCard";

export const columnId = (stage: Stage) => `column-${stage}`;

export function Column({ stage, deals, onAdd }: { stage: Stage; deals: Deal[]; onAdd: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage) });
  const closed = CLOSED_STAGES.includes(stage);
  const figures = columnFigures(deals);

  return (
    <section className={closed ? "col closed" : "col"} aria-label={stage}>
      <div className="colh">
        <span className="pill" style={stageColors(stage) as CSSProperties}>
          {stage}
          <i data-testid="column-count">{figures.count}</i>
        </span>
        <div className="figs">
          {closed ? (
            <div>
              Closed · USD<b data-testid="column-value">{amount(figures.value)}</b>
            </div>
          ) : (
            <>
              <div>
                Value · USD<b data-testid="column-value">{amount(figures.value)}</b>
              </div>
              <div>
                Expected · USD<b data-testid="column-expected">{amount(figures.expected)}</b>
              </div>
            </>
          )}
        </div>
      </div>
      <SortableContext id={columnId(stage)} items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className={isOver && deals.length === 0 ? "col-cards over" : "col-cards"}>
          {deals.map((deal) => (
            <SortableDealCard key={deal.id} deal={deal} />
          ))}
          {deals.length === 0 && <div className="col-empty">No deals here. Drag one in or add one.</div>}
        </div>
      </SortableContext>
      <button type="button" className="add" onClick={onAdd} aria-label={`Add a deal to ${stage}`}>
        + Add deal
      </button>
    </section>
  );
}
