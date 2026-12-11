import { describe, expect, test } from "vitest";
import type { Deal, Stage } from "../types";
import { applyMove, boardTotals, columnFigures, openByStage, toColumns } from "./pipeline";

const TODAY = "2026-12-10";
let nextId = 1;

function deal(stage: Stage, position: number, value = 10_000, probability?: number): Deal {
  const probabilities = { New: 5, Qualified: 20, Proposal: 40, Negotiation: 70, Won: 100, Lost: 0 };
  return {
    id: nextId++,
    name: `${stage} ${position}`,
    organization_id: null,
    contact_id: null,
    stage,
    value,
    probability: probability ?? probabilities[stage],
    close_date: "2027-01-15",
    position,
    created_at: "2026-11-01T09:00:00",
  };
}

/** Column contents as ids, in card order, and positions as stored. */
function layout(deals: Deal[], stage: Stage) {
  return toColumns(deals)[stage].map((d) => [d.id, d.position]);
}

describe("figures", () => {
  test("a column's count, value and expected revenue", () => {
    const deals = [deal("Proposal", 0, 20_000), deal("Proposal", 1, 30_000, 55)];
    expect(columnFigures(deals)).toEqual({ count: 2, value: 50_000, expected: 8_000 + 16_500 });
  });

  test("an empty column is all zeros", () => {
    expect(columnFigures([])).toEqual({ count: 0, value: 0, expected: 0 });
  });

  test("board totals count open deals only", () => {
    const deals = [
      deal("New", 0, 10_000),
      deal("Negotiation", 0, 40_000),
      deal("Won", 0, 99_000),
      deal("Lost", 0, 50_000),
    ];
    expect(boardTotals(deals)).toEqual({ count: 2, value: 50_000, expected: 500 + 28_000 });
  });

  test("open value by stage covers the four open stages in order", () => {
    const byStage = openByStage([deal("Qualified", 0, 5_000), deal("Won", 0, 7_000)]);
    expect(byStage.map((s) => s.stage)).toEqual(["New", "Qualified", "Proposal", "Negotiation"]);
    expect(byStage[1]).toEqual({ stage: "Qualified", count: 1, value: 5_000, expected: 1_000 });
  });
});

describe("toColumns", () => {
  test("orders each column by position", () => {
    const b = deal("New", 1);
    const a = deal("New", 0);
    expect(toColumns([b, a]).New).toEqual([a, b]);
  });
});

describe("applyMove", () => {
  test("moving to another column changes stage and probability, and renumbers both columns", () => {
    const [a, b, c] = [deal("New", 0), deal("New", 1), deal("New", 2)];
    const [x, y] = [deal("Proposal", 0), deal("Proposal", 1)];
    const after = applyMove([a, b, c, x, y], b.id, "Proposal", 1, TODAY);

    const moved = after.find((d) => d.id === b.id)!;
    expect(moved.stage).toBe("Proposal");
    expect(moved.probability).toBe(40);
    expect(moved.close_date).toBe("2027-01-15");
    expect(layout(after, "New")).toEqual([[a.id, 0], [c.id, 1]]);
    expect(layout(after, "Proposal")).toEqual([[x.id, 0], [b.id, 1], [y.id, 2]]);
  });

  test("moving within a column only changes the order", () => {
    const [a, b, c] = [deal("Qualified", 0), deal("Qualified", 1), deal("Qualified", 2, 10_000, 33)];
    const after = applyMove([a, b, c], c.id, "Qualified", 0, TODAY);
    expect(layout(after, "Qualified")).toEqual([[c.id, 0], [a.id, 1], [b.id, 2]]);
    expect(after.find((d) => d.id === c.id)!.probability).toBe(33);
  });

  test("moving down within a column counts the position without the moved card", () => {
    const [a, b, c] = [deal("New", 0), deal("New", 1), deal("New", 2)];
    const after = applyMove([a, b, c], a.id, "New", 2, TODAY);
    expect(layout(after, "New")).toEqual([[b.id, 0], [c.id, 1], [a.id, 2]]);
  });

  test("into Won sets 100% and today's close date; into Lost sets 0%", () => {
    const d = deal("Negotiation", 0);
    const won = applyMove([d], d.id, "Won", 0, TODAY)[0];
    expect([won.stage, won.probability, won.close_date]).toEqual(["Won", 100, TODAY]);
    const lost = applyMove([d], d.id, "Lost", 0, TODAY)[0];
    expect([lost.stage, lost.probability, lost.close_date]).toEqual(["Lost", 0, TODAY]);
  });

  test("out of Won reopens with the new stage's probability", () => {
    const d = deal("Won", 0);
    const reopened = applyMove([d], d.id, "Proposal", 0, TODAY)[0];
    expect([reopened.stage, reopened.probability]).toEqual(["Proposal", 40]);
    // Its close date was the day it was won, so reopening clears it.
    expect(reopened.close_date).toBeNull();
  });

  test("into an empty column, with a position past the end clamped", () => {
    const d = deal("New", 0);
    const after = applyMove([d], d.id, "Qualified", 9, TODAY);
    expect(layout(after, "Qualified")).toEqual([[d.id, 0]]);
    expect(layout(after, "New")).toEqual([]);
  });

  test("leaves other columns and the input list alone", () => {
    const [a, other] = [deal("New", 0), deal("Lost", 3)];
    const before = [a, other];
    const after = applyMove(before, a.id, "Proposal", 0, TODAY);
    expect(after.find((d) => d.id === other.id)).toBe(other);
    expect(before[0].stage).toBe("New");
  });

  test("an unknown deal changes nothing", () => {
    const deals = [deal("New", 0)];
    expect(applyMove(deals, 9999, "Won", 0, TODAY)).toBe(deals);
  });
});
