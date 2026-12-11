import { describe, expect, test } from "vitest";
import { dueLabel, followUpState, isLate, todayIso } from "./status";

const TODAY = "2026-12-10";

describe("isLate", () => {
  test("an open deal whose close date is before today is late", () => {
    expect(isLate({ stage: "Proposal", close_date: "2026-12-09" }, TODAY)).toBe(true);
  });
  test("a close date of today is not late", () => {
    expect(isLate({ stage: "Proposal", close_date: TODAY }, TODAY)).toBe(false);
  });
  test("a close date in the future is not late", () => {
    expect(isLate({ stage: "New", close_date: "2027-01-05" }, TODAY)).toBe(false);
  });
  test("won and lost deals are never late", () => {
    expect(isLate({ stage: "Won", close_date: "2026-01-01" }, TODAY)).toBe(false);
    expect(isLate({ stage: "Lost", close_date: "2026-01-01" }, TODAY)).toBe(false);
  });
  test("a deal with no close date is not late", () => {
    expect(isLate({ stage: "Negotiation", close_date: null }, TODAY)).toBe(false);
  });
});

describe("followUpState", () => {
  const due = (follow_up_date: string | null, done = false) =>
    followUpState({ follow_up_date, done }, TODAY);

  test("before today and not done is overdue", () => {
    expect(due("2026-12-09")).toBe("overdue");
  });
  test("today is upcoming", () => {
    expect(due(TODAY)).toBe("upcoming");
  });
  test("7 days ahead is still upcoming", () => {
    expect(due("2026-12-17")).toBe("upcoming");
  });
  test("8 days ahead is later", () => {
    expect(due("2026-12-18")).toBe("later");
  });
  test("the 7 days run across a month and year end", () => {
    expect(followUpState({ follow_up_date: "2027-01-03", done: false }, "2026-12-28")).toBe("upcoming");
  });
  test("a done follow-up is neither", () => {
    expect(due("2026-12-01", true)).toBeNull();
    expect(due("2026-12-12", true)).toBeNull();
  });
  test("no follow-up date is neither", () => {
    expect(due(null)).toBeNull();
  });
});

describe("dueLabel", () => {
  test.each([
    ["2026-12-03", "7 days"],
    ["2026-12-09", "1 day"],
    [TODAY, "Today"],
    ["2026-12-11", "Tomorrow"],
    ["2026-12-15", "Tue"],
    ["2026-12-30", "Dec 30"],
  ])("%s reads %s", (date, label) => {
    expect(dueLabel(date, TODAY)).toBe(label);
  });
});

test("todayIso uses the local date", () => {
  expect(todayIso(new Date(2026, 11, 10, 23, 59))).toBe(TODAY);
});
