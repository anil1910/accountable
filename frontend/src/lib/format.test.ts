import { describe, expect, test } from "vitest";
import { ago, amount, dateTime, expected, longDate, money, moneyShort, percent, weekdayHeading } from "./format";

describe("money", () => {
  test("shows dollars, thousands separators and the currency", () => {
    expect(money(12_500)).toBe("$12,500 USD");
  });
  test("zero", () => {
    expect(money(0)).toBe("$0 USD");
  });
  test("large amounts", () => {
    expect(money(1_234_567)).toBe("$1,234,567 USD");
  });
  test("rounds cents away", () => {
    expect(money(17_499.6)).toBe("$17,500 USD");
  });
  test("amount alone has no currency, for places that print USD once", () => {
    expect(amount(392_700)).toBe("$392,700");
  });
});

describe("moneyShort", () => {
  test.each([
    [0, "$0"],
    [950, "$950"],
    [8_500, "$8.5K"],
    [12_000, "$12K"],
    [850_000, "$850K"],
    [1_200_000, "$1.2M"],
    [2_310_000, "$2.3M"],
    [15_000_000, "$15M"],
  ])("%d is %s", (value, text) => {
    expect(moneyShort(value)).toBe(text);
  });
});

describe("dates", () => {
  test("a date reads like Dec 10, 2026", () => {
    expect(longDate("2026-12-10")).toBe("Dec 10, 2026");
  });
  test("a moment shows its date the same way", () => {
    expect(longDate("2026-12-10T14:30:00")).toBe("Dec 10, 2026");
  });
  test("no date gives empty text", () => {
    expect(longDate(null)).toBe("");
  });
  test("a moment with its time", () => {
    expect(dateTime("2026-12-10T14:30:00")).toBe("Dec 10, 2026, 2:30 PM");
  });
  test("the dashboard heading", () => {
    expect(weekdayHeading("2026-12-10")).toEqual({ weekday: "Thursday", day: "December 10" });
  });
});

describe("ago", () => {
  const now = new Date(2026, 11, 10, 14, 30); // Thursday, Dec 10, 2:30 PM
  test.each([
    ["2026-12-10T14:25:00", "5m"],
    ["2026-12-10T14:30:00", "1m"],
    ["2026-12-10T12:15:00", "2h"],
    ["2026-12-10T10:15:00", "10:15"],
    ["2026-12-09T16:00:00", "Wed"],
    ["2026-12-04T09:00:00", "Fri"],
    ["2026-12-03T09:00:00", "Dec 3"],
  ])("%s reads %s", (iso, text) => {
    expect(ago(iso, now)).toBe(text);
  });
});

test("percent", () => {
  expect(percent(40)).toBe("40%");
});

test("expected value is value times probability", () => {
  expect(expected(25_000, 70)).toBe(17_500);
  expect(expected(25_000, 0)).toBe(0);
});
