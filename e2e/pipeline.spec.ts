import type { Locator, Page } from "@playwright/test";
import { dialog, dollars, drag, expect, resetDatabase, row, test } from "./helpers";

// Dragging deals on the pipeline board.

test.use({ viewport: { width: 1440, height: 1200 } });
test.beforeEach(resetDatabase);

function column(page: Page, stage: string): Locator {
  return page.getByRole("region", { name: stage, exact: true });
}

function cards(col: Locator): Locator {
  return col.locator("[data-deal-id]");
}

async function cardNames(col: Locator): Promise<string[]> {
  return cards(col).evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
}

async function figure(locator: Locator): Promise<number> {
  return dollars((await locator.textContent()) ?? "");
}

test("drag a card to another column: totals change on drop, and the move is saved", async ({ page }) => {
  await page.goto("/pipeline");
  const newCol = column(page, "New");
  const qualified = column(page, "Qualified");
  await expect(cards(newCol).first()).toBeVisible();

  const card = cards(newCol).first();
  const name = (await card.getAttribute("aria-label"))!;
  const value = dollars((await card.locator(".v").textContent())!);
  const newCount = await cards(newCol).count();
  const qualifiedCount = await cards(qualified).count();
  const newValue = await figure(newCol.getByTestId("column-value"));
  const qualifiedValue = await figure(qualified.getByTestId("column-value"));
  const expectedRevenue = await figure(page.getByTestId("expected-revenue"));
  const openValue = await figure(page.getByTestId("open-value"));

  await drag(page, card, cards(qualified).first(), "top");

  // The board changes on the drop, without a reload.
  await expect(qualified.getByTestId("column-count")).toHaveText(String(qualifiedCount + 1));
  await expect(newCol.getByTestId("column-count")).toHaveText(String(newCount - 1));
  expect(await cardNames(qualified)).toContain(name);
  expect(await figure(newCol.getByTestId("column-value"))).toBe(newValue - value);
  expect(await figure(qualified.getByTestId("column-value"))).toBe(qualifiedValue + value);
  expect(await figure(page.getByTestId("open-value"))).toBe(openValue);
  // New is 5%, Qualified 20%.
  expect(await figure(page.getByTestId("expected-revenue"))).toBe(
    Math.round(expectedRevenue + (value * 15) / 100),
  );
  const moved = qualified.locator("[data-deal-id]", { hasText: name });
  await expect(moved.locator(".prob")).toHaveText("20%");

  // The deal's page shows the stage change; the deals table shows the new stage.
  await moved.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText("Moved from New to Qualified");
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Deals" }).click();
  const tableRow = row(page.getByRole("table", { name: "Deals" }), name);
  await expect(tableRow).toContainText("Qualified");
  await expect(tableRow).toContainText("20%");
});

test("drag a card higher in its own column; it stays there after a refresh", async ({ page }) => {
  await page.goto("/pipeline");
  const proposal = column(page, "Proposal");
  await expect(cards(proposal).first()).toBeVisible();
  const before = await cardNames(proposal);
  expect(before.length).toBeGreaterThanOrEqual(3);

  await drag(page, cards(proposal).nth(2), cards(proposal).first(), "top");
  const after = [before[2], before[0], before[1], ...before.slice(3)];
  await expect.poll(() => cardNames(proposal)).toEqual(after);

  await page.reload();
  await expect(cards(proposal).first()).toBeVisible();
  expect(await cardNames(proposal)).toEqual(after);
});

test("into Won sets 100%, into Lost sets 0%", async ({ page }) => {
  await page.goto("/pipeline");
  const negotiation = column(page, "Negotiation");
  const won = column(page, "Won");
  const lost = column(page, "Lost");
  await expect(cards(negotiation).first()).toBeVisible();
  const name = (await cards(negotiation).first().getAttribute("aria-label"))!;
  const wonValue = await figure(won.getByTestId("column-value"));
  const value = dollars((await cards(negotiation).first().locator(".v").textContent())!);

  await drag(page, cards(negotiation).first(), cards(won).first(), "top");
  await expect.poll(() => cardNames(won)).toContain(name);
  expect(await figure(won.getByTestId("column-value"))).toBe(wonValue + value);

  await page.goto("/deals");
  const deals = page.getByRole("table", { name: "Deals" });
  await expect(row(deals, name)).toContainText("Won");
  await expect(row(deals, name)).toContainText("100%");

  await page.goto("/pipeline");
  const card = won.locator("[data-deal-id]", { hasText: name });
  await drag(page, card, cards(lost).first(), "top");
  await expect.poll(() => cardNames(lost)).toContain(name);

  await page.goto("/deals");
  await expect(row(deals, name)).toContainText("Lost");
  await expect(row(deals, name)).toContainText("0%");
});

test("a column's + adds a deal at that stage", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add a deal to Proposal" }).click();
  const add = dialog(page, "New deal");
  await expect(add.getByLabel("Stage")).toHaveValue("Proposal");
  await add.getByLabel("Name").fill("Column plus deal");
  await add.getByLabel("Value (USD)").fill("9000");
  await add.getByRole("button", { name: "Save" }).click();
  await expect(add).toBeHidden();

  const card = column(page, "Proposal").locator("[data-deal-id]", { hasText: "Column plus deal" });
  await expect(card).toContainText("40%");
  await expect(card).toContainText("$9,000 USD");
});

test("late cards show their tag and date", async ({ page }) => {
  await page.goto("/pipeline");
  const late = page.locator(".card.late");
  await expect(late.first()).toBeVisible();
  expect(await late.count()).toBeGreaterThanOrEqual(4);
  await expect(late.first().getByText("Late", { exact: true })).toBeVisible();
});
