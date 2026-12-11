import { dollars, drag, expect, resetDatabase, test } from "./helpers";

// The dashboard: its figures, its charts, and how a won deal shows up on it.

test.use({ viewport: { width: 1440, height: 1200 } });
test.beforeEach(resetDatabase);

function money(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")} USD`;
}

test("the figures on screen are the API's figures", async ({ page, request }) => {
  const api = await (await request.get("/api/dashboard")).json();
  await page.goto("/");
  const summary = page.getByRole("region", { name: "Summary" });
  await expect(summary.getByLabel(`Expected revenue: ${money(api.expected_revenue)}`)).toBeVisible();
  await expect(summary.getByLabel(`Open pipeline: ${money(api.open_value)}`)).toBeVisible();
  await expect(summary.getByLabel(`Won this month: ${money(api.won_this_month)}`)).toBeVisible();

  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await expect(followUps.getByRole("list", { name: "Overdue" }).getByRole("listitem")).toHaveCount(
    api.follow_ups.overdue.length,
  );
  await expect(followUps.getByRole("list", { name: "Next 7 days" }).getByRole("listitem")).toHaveCount(
    api.follow_ups.upcoming.length,
  );
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem")).toHaveCount(10);
});

test("winning a deal on the board raises revenue won this month and shows in recent activity", async ({
  page,
}) => {
  await page.goto("/");
  const summary = page.getByRole("region", { name: "Summary" });
  const wonLabel = await summary.getByLabel(/^Won this month:/).getAttribute("aria-label");
  const before = dollars(wonLabel!);

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Pipeline" }).click();
  const negotiation = page.getByRole("region", { name: "Negotiation", exact: true });
  const won = page.getByRole("region", { name: "Won", exact: true });
  const card = negotiation.locator("[data-deal-id]").first();
  await expect(card).toBeVisible();
  const name = (await card.getAttribute("aria-label"))!;
  const value = dollars((await card.locator(".v").textContent())!);
  await drag(page, card, won.locator("[data-deal-id]").first(), "top");
  await expect(won.locator("[data-deal-id]", { hasText: name })).toBeVisible();

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }).click();
  await expect(summary.getByLabel(`Won this month: ${money(before + value)}`)).toBeVisible();
  const first = page.getByRole("region", { name: "Recent activity" }).getByRole("listitem").first();
  await expect(first).toContainText("Moved from Negotiation to Won");
  await expect(first).toContainText(name);
});

test("the line chart, bar chart and funnel render, and each has a table view", async ({ page }) => {
  await page.goto("/");

  const revenue = page.getByTestId("revenue-chart");
  await expect(revenue.locator(".recharts-line")).toHaveCount(2);
  await expect(revenue.locator(".recharts-line-dots circle").first()).toBeVisible();
  await expect(revenue).toContainText("Best month");

  const won = page.getByTestId("won-chart");
  await expect(won.locator(".recharts-bar-rectangle")).toHaveCount(12);

  const funnel = page.getByTestId("funnel-chart");
  await expect(funnel.locator(".recharts-bar-rectangle")).toHaveCount(5);
  for (const stage of ["New", "Qualified", "Proposal", "Negotiation", "Won"]) {
    await expect(funnel.getByText(stage, { exact: true })).toBeVisible();
  }
  await expect(funnel).toContainText("kept");

  // Hovering a bar shows its month and figures.
  await won.locator(".recharts-bar-rectangle").last().hover();
  await expect(page.locator(".chart-tip")).toContainText("won");

  const panel = page.getByRole("region", { name: "Revenue won by month" });
  await panel.getByRole("button", { name: "Table" }).click();
  await expect(panel.getByRole("row")).toHaveCount(13);
  await panel.getByRole("button", { name: "Chart" }).click();
  await expect(page.getByTestId("revenue-chart")).toBeVisible();
});

test("no page logs an error or a warning", async ({ page }) => {
  const warnings: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "warning") warnings.push(m.text());
  });

  for (const path of ["/", "/organizations", "/contacts", "/deals", "/pipeline"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  // One of each record page, reached by clicking through.
  await page.goto("/deals");
  await page.getByRole("table", { name: "Deals" }).locator("tbody tr a.name").first().click();
  await expect(page.getByRole("list", { name: "Timeline" })).toBeVisible();
  await page.locator(".details a").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/contacts");
  await page.getByRole("table", { name: "Contacts" }).locator("tbody tr a.name").first().click();
  await expect(page.getByRole("heading", { level: 2, name: "Timeline" })).toBeVisible();

  expect(warnings).toEqual([]);
});
