import { test as base, expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { execSync } from "node:child_process";
import { TEST_DB } from "./testDb";

/** Refill the test database with the sample data, as `npm run seed` does. */
export function resetDatabase() {
  execSync("uv run --directory backend python -m app.seed", {
    env: { ...process.env, ACCOUNTABLE_DB: TEST_DB },
    stdio: "pipe",
  });
}

const allowed = new WeakMap<Page, RegExp[]>();

/** Lets one test expect a console error, such as a 404 for a missing record. */
export function allowConsoleError(page: Page, pattern: RegExp) {
  allowed.set(page, [...(allowed.get(page) ?? []), pattern]);
}

/** Every test fails if the page logs an error or a warning, or throws. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() !== "error" && message.type() !== "warning") return;
      const text = `${message.type()}: ${message.text()} ${message.location().url}`;
      if (!(allowed.get(page) ?? []).some((p) => p.test(text))) problems.push(text);
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await use(page);
    expect(problems, "errors and warnings in the browser console").toEqual([]);
  },
});

export { expect };

/** A local date `days` from today, as `2026-12-10`. Browser and tests share a clock. */
export function isoDay(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Create records straight through the API, for tests about something else. */
export async function create<T = { id: number; name: string }>(
  request: APIRequestContext,
  kind: "organizations" | "contacts" | "deals" | "activities",
  data: object,
): Promise<T> {
  const response = await request.post(`/api/${kind}`, { data });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}

export function dialog(page: Page, name: string | RegExp): Locator {
  return page.getByRole("dialog", { name });
}

export function rows(table: Locator): Locator {
  return table.locator("tbody tr");
}

export function row(table: Locator, text: string): Locator {
  return rows(table).filter({ hasText: text });
}

/** The text of one column, top to bottom. */
export async function columnTexts(table: Locator, column: number): Promise<string[]> {
  return rows(table).evaluateAll(
    (trs, i) => trs.map((tr) => ((tr as HTMLTableRowElement).cells[i].textContent ?? "").trim()),
    column,
  );
}

/** Click a column heading, then check the column reads in that order. */
export async function sortBy(
  table: Locator,
  heading: string,
  order: "ascending" | "descending",
) {
  const th = table.getByRole("columnheader", { name: heading });
  for (let i = 0; i < 2 && (await th.getAttribute("aria-sort")) !== order; i++) {
    await th.getByRole("button").click();
  }
  await expect(th).toHaveAttribute("aria-sort", order);
}

export function expectSorted<T>(values: T[], order: "ascending" | "descending") {
  const sorted = [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (order === "descending") sorted.reverse();
  expect(values).toEqual(sorted);
}

/**
 * Drag one element onto another the way a person does: press, move a little
 * to start the drag, glide over in steps, settle, release. Playwright's
 * dragTo() is too quick for dnd-kit's pointer sensor. `at` picks where on the
 * target to drop: its top edge puts the card above it.
 */
export async function drag(page: Page, source: Locator, target: Locator, at: "top" | "middle" = "middle") {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("drag: source or target is not on screen");

  // Press on the card's right edge, away from its link.
  const startX = from.x + from.width - 12;
  const startY = from.y + from.height / 2;
  const endX = to.x + to.width / 2;
  const endY = at === "top" ? to.y + 6 : to.y + to.height / 2;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 4, startY + 8, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 25 });
  await page.mouse.move(endX, endY + 2, { steps: 4 });
  await page.waitForTimeout(150);
  await page.mouse.up();
}

/** `$12,500 USD` to 12500. */
export function dollars(text: string): number {
  return Number(text.replace(/[^0-9.]/g, ""));
}
