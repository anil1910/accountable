import { CLOSED_STAGES, OPEN_STAGES, PROBABILITY, STAGES, type Deal, type Stage, type StageFigures } from "../types";
import { expected } from "./format";

export type Columns = Record<Stage, Deal[]>;

function byCardOrder(a: Deal, b: Deal): number {
  return a.position - b.position || a.id - b.id;
}

/** The deals in each pipeline column, in card order. */
export function toColumns(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGES.map((s) => [s, [] as Deal[]])) as Columns;
  for (const deal of deals) columns[deal.stage].push(deal);
  for (const stage of STAGES) columns[stage].sort(byCardOrder);
  return columns;
}

/** A column's count, total value and expected revenue. */
export function columnFigures(deals: Deal[]): { count: number; value: number; expected: number } {
  return {
    count: deals.length,
    value: deals.reduce((sum, d) => sum + d.value, 0),
    expected: deals.reduce((sum, d) => sum + expected(d.value, d.probability), 0),
  };
}

/** The board's totals count open deals only. */
export function boardTotals(deals: Deal[]): { count: number; value: number; expected: number } {
  return columnFigures(deals.filter((d) => OPEN_STAGES.includes(d.stage)));
}

/** Open value by stage, for the strip above the board. */
export function openByStage(deals: Deal[]): StageFigures[] {
  const columns = toColumns(deals);
  return OPEN_STAGES.map((stage) => ({ stage, ...columnFigures(columns[stage]) }));
}

/**
 * The deals after moving one to `position` in the `toStage` column, as the
 * backend's move_deal does it: the position is clamped to the column, both
 * columns are renumbered 0..n, and a new stage brings its probability, plus
 * today's close date for Won and Lost. Reopening a Won or Lost deal clears
 * its close date, which was the day it closed.
 */
export function applyMove(
  deals: Deal[],
  dealId: number,
  toStage: Stage,
  position: number,
  today: string,
): Deal[] {
  const moving = deals.find((d) => d.id === dealId);
  if (!moving) return deals;
  const fromStage = moving.stage;
  const changed = fromStage !== toStage;
  const moved: Deal = changed
    ? {
        ...moving,
        stage: toStage,
        probability: PROBABILITY[toStage],
        close_date: CLOSED_STAGES.includes(toStage)
          ? today
          : CLOSED_STAGES.includes(fromStage)
            ? null
            : moving.close_date,
      }
    : moving;

  const columns = toColumns(deals.filter((d) => d.id !== dealId));
  const target = columns[toStage];
  target.splice(Math.max(0, Math.min(position, target.length)), 0, moved);

  const positions = new Map<number, number>();
  for (const stage of changed ? [fromStage, toStage] : [toStage]) {
    columns[stage].forEach((d, i) => positions.set(d.id, i));
  }
  return deals.map((d) => {
    const base = d.id === dealId ? moved : d;
    const position = positions.get(d.id);
    return position === undefined ? base : { ...base, position };
  });
}
