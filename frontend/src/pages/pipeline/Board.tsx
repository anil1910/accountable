import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  getFirstCollision,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMoveDeal } from "../../api/queries";
import { DealForm } from "../../components/DealForm";
import { ErrorBox } from "../../components/Modal";
import { toColumns } from "../../lib/pipeline";
import { STAGES, type Deal, type Stage } from "../../types";
import { Column } from "./Column";
import { DealCard } from "./DealCard";

type IdColumns = Record<Stage, number[]>;

function stageOfColumn(id: UniqueIdentifier): Stage | null {
  const stage = String(id).replace(/^column-/, "");
  return String(id).startsWith("column-") && (STAGES as readonly string[]).includes(stage)
    ? (stage as Stage)
    : null;
}

function findStage(columns: IdColumns, id: UniqueIdentifier): Stage | null {
  return stageOfColumn(id) ?? STAGES.find((s) => columns[s].includes(Number(id))) ?? null;
}

/**
 * The pipeline board, following dnd-kit's multiple-containers pattern: while
 * a card is dragged, a local copy of the columns follows the pointer; on drop,
 * the move goes to the cached deal list at once and then to the server.
 */
export function Board({ deals }: { deals: Deal[] }) {
  const { move, error, reset } = useMoveDeal();
  const [adding, setAdding] = useState<Stage | null>(null);
  const [drag, setDrag] = useState<{ id: number; from: Stage; index: number; columns: IdColumns } | null>(null);

  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);
  const saved = useMemo(() => {
    const columns = toColumns(deals);
    return Object.fromEntries(STAGES.map((s) => [s, columns[s].map((d) => d.id)])) as IdColumns;
  }, [deals]);
  const columns = drag?.columns ?? saved;

  // dnd-kit's multiple-containers recipe. Right after a card crosses into
  // another column, the collision check would see the old column again and
  // send it back, forever. So: aim at the card under the pointer, or the
  // closest card in the column under it, and hold the last target steady for
  // one frame after a column change.
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const justMoved = useRef(false);
  useEffect(() => {
    requestAnimationFrame(() => {
      justMoved.current = false;
    });
  }, [columns]);

  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointerHits = pointerWithin(args);
    const hits = pointerHits.length > 0 ? pointerHits : rectIntersection(args);
    let overId = getFirstCollision(hits, "id");
    if (overId != null) {
      const stage = stageOfColumn(overId);
      if (stage) {
        const ids = columnsRef.current[stage];
        if (ids.length > 0) {
          overId =
            closestCenter({
              ...args,
              droppableContainers: args.droppableContainers.filter((c) => ids.includes(Number(c.id))),
            })[0]?.id ?? overId;
        }
      }
      lastOverId.current = overId;
      return [{ id: overId }];
    }
    if (justMoved.current) lastOverId.current = args.active.id;
    return lastOverId.current != null ? [{ id: lastOverId.current }] : [];
  }, []);

  const sensors = useSensors(
    // A small move starts a drag, so clicking a card's name still opens it.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    reset();
    const id = Number(active.id);
    const from = findStage(saved, id);
    if (from) setDrag({ id, from, index: saved[from].indexOf(id), columns: saved });
  };

  // Crossing into another column moves the card there straight away, so the
  // drop marker shows where it will land.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const translated = active.rect.current.translated;
    // Drag events can come faster than renders, so work from the latest state.
    setDrag((current) => {
      if (!current) return current;
      const from = findStage(current.columns, active.id);
      const to = findStage(current.columns, over.id);
      if (!from || !to || from === to) return current;

      justMoved.current = true;
      const target = current.columns[to];
      let index = target.length;
      if (!stageOfColumn(over.id)) {
        const below = translated !== null && translated.top > over.rect.top + over.rect.height / 2;
        index = target.indexOf(Number(over.id)) + (below ? 1 : 0);
      }
      return {
        ...current,
        columns: {
          ...current.columns,
          [from]: current.columns[from].filter((id) => id !== current.id),
          [to]: [...target.slice(0, index), current.id, ...target.slice(index)],
        },
      };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!drag || !over) {
      setDrag(null);
      return;
    }
    const stage = findStage(drag.columns, active.id)!;
    let ids = drag.columns[stage];
    if (!stageOfColumn(over.id) && findStage(drag.columns, over.id) === stage) {
      ids = arrayMove(ids, ids.indexOf(drag.id), ids.indexOf(Number(over.id)));
    }
    const position = ids.indexOf(drag.id);
    if (stage !== drag.from || position !== drag.index) {
      move({ dealId: drag.id, stage, position });
    }
    setDrag(null);
  };

  const dragged = drag ? byId.get(drag.id) : undefined;

  return (
    <>
      <ErrorBox error={error && new Error(`The move was not saved: ${error.message}`)} />
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDrag(null)}
      >
        <div className="board">
          {STAGES.map((stage) => (
            <Fragment key={stage}>
              {stage === "Won" && (
                <div className="sep" aria-hidden="true">
                  <span />
                </div>
              )}
              <Column
                stage={stage}
                deals={columns[stage].map((id) => byId.get(id)).filter((d): d is Deal => d !== undefined)}
                onAdd={() => setAdding(stage)}
              />
            </Fragment>
          ))}
        </div>
        <DragOverlay>{dragged ? <DealCard deal={dragged} lifted /> : null}</DragOverlay>
      </DndContext>
      {adding && <DealForm defaults={{ stage: adding }} onClose={() => setAdding(null)} />}
    </>
  );
}
