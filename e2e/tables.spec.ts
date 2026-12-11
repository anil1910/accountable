import {
  columnTexts,
  create,
  dialog,
  dollars,
  expect,
  expectSorted,
  isoDay,
  resetDatabase,
  row,
  rows,
  sortBy,
  test,
} from "./helpers";

// Add, search, sort, edit and delete in each table, checking each change
// after a refresh.

test.beforeEach(resetDatabase);

test("organizations table", async ({ page }) => {
  await page.goto("/organizations");
  const table = page.getByRole("table", { name: "Organizations" });

  // Add
  await page.getByRole("button", { name: "+ Add organization" }).click();
  const add = dialog(page, "Add organization");
  await add.getByLabel("Name").fill("Zephyr Test Works");
  await add.getByLabel("Industry").fill("Testing");
  await add.getByLabel("Website").fill("zephyr.example");
  await add.getByRole("button", { name: "Save" }).click();
  await expect(add).toBeHidden();
  await expect(row(table, "Zephyr Test Works")).toContainText("Testing");
  await page.reload();
  await expect(row(table, "Zephyr Test Works")).toContainText("zephyr.example");

  // Search by name, then by industry
  const search = page.getByLabel("Search organizations");
  await search.fill("zephyr");
  await expect(rows(table)).toHaveCount(1);
  await search.fill("logistics");
  await expect(rows(table)).toHaveCount(2);
  for (const industry of await columnTexts(table, 1)) expect(industry).toBe("Logistics");
  await search.fill("no such organization");
  await expect(page.getByText("Nothing matches your search.")).toBeVisible();
  await search.fill("");

  // Sort by name both ways, then by deal count
  await sortBy(table, "Name", "ascending");
  expectSorted((await columnTexts(table, 0)).map((s) => s.toLowerCase()), "ascending");
  await sortBy(table, "Name", "descending");
  expectSorted((await columnTexts(table, 0)).map((s) => s.toLowerCase()), "descending");
  await sortBy(table, "Deals", "descending");
  expectSorted((await columnTexts(table, 4)).map(Number), "descending");

  // Edit
  await row(table, "Zephyr Test Works").getByRole("button", { name: "Edit" }).click();
  const edit = dialog(page, "Edit organization");
  await expect(edit.getByLabel("Name")).toHaveValue("Zephyr Test Works");
  await edit.getByLabel("Name").fill("Zephyr Works");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(row(table, "Zephyr Works")).toBeVisible();
  await expect(row(table, "Zephyr Test Works")).toHaveCount(0);

  // Delete, after the dialog
  await row(table, "Zephyr Works").getByRole("button", { name: "Delete" }).click();
  const confirm = dialog(page, "Delete Zephyr Works?");
  await expect(confirm).toContainText("Nothing else is linked to it.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();
  await expect(row(table, "Zephyr Works")).toHaveCount(0);
  await page.reload();
  await expect(rows(table)).not.toHaveCount(0);
  await expect(row(table, "Zephyr Works")).toHaveCount(0);
});

test("contacts table, with the status filter", async ({ page }) => {
  await page.goto("/contacts");
  const table = page.getByRole("table", { name: "Contacts" });

  // Add, linked to an organization
  await page.getByRole("button", { name: "+ Add contact" }).click();
  const add = dialog(page, "Add contact");
  await add.getByLabel("Name").fill("Quinn Tester");
  await add.getByLabel("Job title").fill("Buyer");
  await add.getByLabel("Organization").selectOption({ label: "Bluewater Freight" });
  await add.getByLabel("Email").fill("quinn@example.com");
  await add.getByLabel("Status").selectOption("qualified");
  await add.getByRole("button", { name: "Save" }).click();
  await expect(add).toBeHidden();
  await page.reload();
  const quinn = row(table, "Quinn Tester");
  await expect(quinn).toContainText("Bluewater Freight");
  await expect(quinn).toContainText("Qualified");

  // Search by organization and by email
  const search = page.getByLabel("Search contacts");
  await search.fill("bluewater");
  for (const org of await columnTexts(table, 2)) expect(org).toBe("Bluewater Freight");
  await search.fill("quinn@example");
  await expect(rows(table)).toHaveCount(1);
  await search.fill("");

  // Filter by status
  const filters = page.getByRole("group", { name: "Filter by status" });
  await filters.getByRole("button", { name: "Customers" }).click();
  await expect(rows(table).first()).toBeVisible();
  for (const status of await columnTexts(table, 5)) expect(status).toBe("Customer");
  await filters.getByRole("button", { name: "Qualified" }).click();
  await expect(quinn).toBeVisible();
  for (const status of await columnTexts(table, 5)) expect(status).toBe("Qualified");
  await filters.getByRole("button", { name: "All" }).click();

  // Sort by name both ways, and by organization
  await sortBy(table, "Name", "descending");
  expectSorted((await columnTexts(table, 0)).map((s) => s.toLowerCase()), "descending");
  await sortBy(table, "Name", "ascending");
  expectSorted((await columnTexts(table, 0)).map((s) => s.toLowerCase()), "ascending");
  await sortBy(table, "Organization", "ascending");
  const orgs = (await columnTexts(table, 2)).filter((o) => o !== "None");
  expectSorted(orgs.map((s) => s.toLowerCase()), "ascending");

  // Edit
  await quinn.getByRole("button", { name: "Edit" }).click();
  const edit = dialog(page, "Edit contact");
  await edit.getByLabel("Job title").fill("Head of Buying");
  await edit.getByLabel("Status").selectOption("customer");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(quinn).toContainText("Head of Buying");
  await expect(quinn).toContainText("Customer");

  // Delete
  await quinn.getByRole("button", { name: "Delete" }).click();
  const confirm = dialog(page, "Delete Quinn Tester?");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();
  await page.reload();
  await expect(rows(table)).not.toHaveCount(0);
  await expect(quinn).toHaveCount(0);
});

test("deals table, with the Late tag", async ({ page }) => {
  await page.goto("/deals");
  const table = page.getByRole("table", { name: "Deals" });

  // The sample data has late deals, and they show their tag.
  await expect(table.getByText("Late", { exact: true }).first()).toBeVisible();

  // Add an open deal whose close date has passed: it is late.
  await page.getByRole("button", { name: "+ Add deal" }).click();
  const add = dialog(page, "New deal");
  await add.getByLabel("Name").fill("Overdue test deal");
  await add.getByLabel("Value (USD)").fill("12500");
  await add.getByLabel("Stage").selectOption("Proposal");
  await add.getByLabel("Close date").fill(isoDay(-3));
  await add.getByLabel("Organization").selectOption({ label: "Quillstack" });
  await add.getByRole("button", { name: "Save" }).click();
  await expect(add).toBeHidden();
  await page.reload();
  const deal = row(table, "Overdue test deal");
  await expect(deal).toContainText("$12,500 USD");
  await expect(deal).toContainText("40%");
  await expect(deal).toContainText("Quillstack");
  await expect(deal.getByText("Late", { exact: true })).toBeVisible();

  // Search by stage and by organization
  const search = page.getByLabel("Search deals");
  await search.fill("negotiation");
  for (const stage of await columnTexts(table, 3)) expect(stage).toBe("Negotiation");
  await search.fill("overdue test");
  await expect(rows(table)).toHaveCount(1);
  await search.fill("");

  // Sort by value both ways
  await sortBy(table, "Value", "ascending");
  expectSorted((await columnTexts(table, 4)).map(dollars), "ascending");
  await sortBy(table, "Value", "descending");
  expectSorted((await columnTexts(table, 4)).map(dollars), "descending");

  // Edit: a later close date ends the lateness; a new value shows.
  await deal.getByRole("button", { name: "Edit" }).click();
  const edit = dialog(page, "Edit deal");
  await edit.getByLabel("Value (USD)").fill("15000");
  await edit.getByLabel("Close date").fill(isoDay(30));
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(deal).toContainText("$15,000 USD");
  await expect(deal.getByText("Late", { exact: true })).toHaveCount(0);

  // Delete
  await deal.getByRole("button", { name: "Delete" }).click();
  const confirm = dialog(page, "Delete Overdue test deal?");
  await expect(confirm).toContainText("Nothing else is linked to it.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();
  await page.reload();
  await expect(rows(table)).not.toHaveCount(0);
  await expect(deal).toHaveCount(0);
});

test("changing a deal's stage in the form takes the new stage's probability", async ({ page }) => {
  await page.goto("/deals");
  const table = page.getByRole("table", { name: "Deals" });
  await page.getByRole("button", { name: "+ Add deal" }).click();
  const add = dialog(page, "New deal");
  await add.getByLabel("Name").fill("Stage test deal");
  await add.getByLabel("Value (USD)").fill("20000");
  await add.getByRole("button", { name: "Save" }).click();
  const deal = row(table, "Stage test deal");
  await expect(deal).toContainText("New");
  await expect(deal).toContainText("5%");

  await deal.getByRole("button", { name: "Edit" }).click();
  const edit = dialog(page, "Edit deal");
  await edit.getByLabel("Stage").selectOption("Won");
  await expect(edit.getByLabel("Probability (%)")).toBeDisabled();
  await expect(edit.getByLabel("Close date")).toHaveValue(isoDay(0));
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(deal).toContainText("Won");
  await expect(deal).toContainText("100%");
});

test("a won deal keeps a close date, and reopening it clears the date it was won", async ({ page, request }) => {
  const won = await create(request, "deals", {
    name: "Reopen test deal",
    value: 12000,
    stage: "Won",
    close_date: isoDay(-40),
  });
  await page.goto(`/deals/${won.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  const edit = dialog(page, "Edit deal");

  // A Won deal can't be saved without a close date.
  await edit.getByLabel("Close date").fill("");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeVisible();
  expect(await edit.getByLabel("Close date").evaluate((el) => (el as HTMLInputElement).validity.valueMissing)).toBe(
    true,
  );

  // Reopening shows, then saves, no close date: the deal isn't late.
  await edit.getByLabel("Stage").selectOption("Proposal");
  await expect(edit.getByLabel("Close date")).toHaveValue("");
  await expect(edit.getByLabel("Probability (%)")).toHaveValue("40");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("deal-probability")).toHaveText("40%");
  await expect(page.getByText("Not set")).toBeVisible();
  await expect(page.getByText("Late", { exact: true })).toHaveCount(0);
});

test("a blank probability in the edit form saves the stage's probability", async ({ page, request }) => {
  const deal = await create(request, "deals", { name: "Blank probability deal", value: 8000, stage: "Proposal", probability: 55 });
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByTestId("deal-probability")).toHaveText("55%");
  await page.getByRole("button", { name: "Edit" }).click();
  const edit = dialog(page, "Edit deal");
  await edit.getByLabel("Probability (%)").fill("");
  await expect(edit.getByLabel("Probability (%)")).toHaveAttribute("placeholder", "40");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("deal-probability")).toHaveText("40%");
});

test("a probability typed while changing stage is kept, even if it is the old one", async ({ page, request }) => {
  const deal = await create(request, "deals", { name: "Typed probability deal", value: 9000, stage: "Proposal", probability: 55 });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  const edit = dialog(page, "Edit deal");
  await edit.getByLabel("Stage").selectOption("Negotiation");
  await expect(edit.getByLabel("Probability (%)")).toHaveValue("70");
  await edit.getByLabel("Probability (%)").fill("55");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("deal-probability")).toHaveText("55%");
  await expect(page.locator(".stage-tag", { hasText: "Negotiation" })).toBeVisible();
});
