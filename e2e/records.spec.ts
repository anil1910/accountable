import { allowConsoleError, create, dialog, expect, resetDatabase, row, test } from "./helpers";

// Record pages, and what deleting does to the records linked to them.

test.beforeEach(resetDatabase);

async function makeAccount(request: Parameters<typeof create>[0]) {
  const org = await create(request, "organizations", { name: "Linkline Ltd", industry: "Testing" });
  const ada = await create(request, "contacts", { name: "Ada Linkline", organization_id: org.id, job_title: "CFO" });
  const ben = await create(request, "contacts", { name: "Ben Linkline", organization_id: org.id });
  const deal = await create(request, "deals", {
    name: "Linkline rollout",
    value: 30000,
    stage: "Qualified",
    organization_id: org.id,
    contact_id: ada.id,
  });
  return { org, ada, ben, deal };
}

test("record pages show their linked records and link to each other", async ({ page, request }) => {
  const { org } = await makeAccount(request);

  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Linkline Ltd");
  await expect(page.getByText("Testing, 2 contacts, 1 deal.")).toBeVisible();
  const contacts = page.getByRole("list", { name: "Contacts" });
  await expect(contacts.getByRole("link")).toHaveText(["Ada Linkline", "Ben Linkline"]);
  const deals = page.getByRole("list", { name: "Deals" });
  await expect(deals).toContainText("Linkline rollout");
  await expect(deals).toContainText("$30,000 USD");

  // Organization -> contact: its organization, its deals and its timeline
  await contacts.getByRole("link", { name: "Ada Linkline" }).click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await expect(page.getByText("CFO at Linkline Ltd")).toBeVisible();
  await expect(page.getByRole("link", { name: "Linkline Ltd" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Deals" })).toContainText("Linkline rollout");
  await expect(page.getByRole("button", { name: "Log activity" })).toBeVisible();

  // Contact -> deal: its organization, main contact and figures
  await page.getByRole("list", { name: "Deals" }).getByRole("link", { name: "Linkline rollout" }).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByTestId("deal-value")).toHaveText("$30,000USD");
  await expect(page.getByTestId("deal-probability")).toHaveText("20%");
  await expect(page.getByRole("link", { name: "Linkline Ltd" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ada Linkline" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log activity" })).toBeVisible();

  // The quick search in the top bar finds any record by name.
  await page.getByLabel("Search everything").fill("ben link");
  await page.getByRole("list", { name: "Search results" }).getByRole("link", { name: /Ben Linkline/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ben Linkline");
});

test("deleting an organization keeps its contacts and deals, unlinked", async ({ page, request }) => {
  const { org } = await makeAccount(request);

  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const confirm = dialog(page, "Delete Linkline Ltd?");
  await expect(confirm).toContainText("Its 2 contacts and 1 deal will be kept and unlinked.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(row(page.getByRole("table", { name: "Organizations" }), "Linkline Ltd")).toHaveCount(0);

  await page.goto("/contacts");
  await page.getByLabel("Search contacts").fill("linkline");
  const contacts = page.getByRole("table", { name: "Contacts" });
  await expect(row(contacts, "Ada Linkline")).toContainText("None");
  await expect(row(contacts, "Ben Linkline")).toContainText("None");

  await page.goto("/deals");
  const deal = row(page.getByRole("table", { name: "Deals" }), "Linkline rollout");
  await expect(deal).toContainText("Ada Linkline");
  await expect(deal).toContainText("None");
});

test("deleting a contact keeps its deal without a main contact", async ({ page, request }) => {
  const { ada, deal } = await makeAccount(request);
  await create(request, "activities", { type: "call", contact_id: ada.id, description: "Intro call" });

  await page.goto(`/contacts/${ada.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const confirm = dialog(page, "Delete Ada Linkline?");
  await expect(confirm).toContainText(
    "Its 1 deal will be kept without a main contact. Its 1 activity will be deleted.",
  );
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/contacts$/);

  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Linkline rollout");
  await expect(page.getByText("With Linkline Ltd.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ada Linkline" })).toHaveCount(0);
});

test("deleting a deal from its page says what goes with it", async ({ page, request }) => {
  const { org, deal } = await makeAccount(request);
  await create(request, "activities", { type: "note", deal_id: deal.id, description: "Budget approved" });
  await request.post(`/api/deals/${deal.id}/move`, { data: { stage: "Proposal", position: 0 } });

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const confirm = dialog(page, "Delete Linkline rollout?");
  await expect(confirm).toContainText("Its 1 activity and 1 stage change will be deleted.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/deals$/);

  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByText("No deals with this organization yet.")).toBeVisible();
});

test("a record that does not exist says so", async ({ page }) => {
  // The app asks the API for deal 99999 and gets a 404, which the browser logs.
  allowConsoleError(page, /404.*\/api\/deals\/99999/);
  await page.goto("/deals/99999");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await page.getByRole("link", { name: "Back to deals" }).click();
  await expect(page.getByRole("table", { name: "Deals" })).toBeVisible();
});

test("an address with no record id shows Not found", async ({ page }) => {
  for (const path of ["/deals/abc", "/contacts/0", "/organizations/1.5"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Not found");
  }
});
