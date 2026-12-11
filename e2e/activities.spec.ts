import { create, dialog, expect, isoDay, resetDatabase, test } from "./helpers";

// Logging activities and completing follow-ups.

test.beforeEach(resetDatabase);

test("log a call with a follow-up, see it on the dashboard, mark it done", async ({ page, request }) => {
  const contact = await create(request, "contacts", { name: "Fiona Follow" });

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByText("Nothing logged yet.")).toBeVisible();
  await page.getByRole("button", { name: "Log activity" }).click();
  const log = dialog(page, "Log activity");
  await log.getByLabel("Type").selectOption("call");
  await log.getByLabel("What happened").fill("Talked through the renewal terms");
  await log.getByLabel("Follow up on").fill(isoDay(2));
  await log.getByRole("button", { name: "Save" }).click();
  await expect(log).toBeHidden();

  // Top of the timeline
  const timeline = page.getByRole("list", { name: "Timeline" });
  const first = timeline.getByRole("listitem").first();
  await expect(first).toContainText("Call");
  await expect(first).toContainText("Talked through the renewal terms");

  // On the dashboard, under the next 7 days
  await page.getByRole("link", { name: "Dashboard" }).click();
  const upcoming = page.getByRole("list", { name: "Next 7 days" });
  await expect(upcoming).toContainText("Talked through the renewal terms");
  await expect(upcoming).toContainText("Fiona Follow");

  // Tick it: it leaves the follow-ups, and stays done after a refresh.
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await followUps.getByRole("checkbox", { name: "Mark done: Talked through the renewal terms" }).check();
  await expect(followUps.getByText("Talked through the renewal terms")).toHaveCount(0);
  await page.reload();
  await expect(followUps.getByRole("list", { name: "Next 7 days" })).toBeVisible();
  await expect(followUps.getByText("Talked through the renewal terms")).toHaveCount(0);

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("list", { name: "Timeline" }).getByRole("checkbox", { name: "Done" })).toBeChecked();
});

test("an overdue follow-up shows as overdue, and done can be ticked on the timeline", async ({ page, request }) => {
  const deal = await create(request, "deals", { name: "Overdue follow deal", value: 5000 });
  await create(request, "activities", {
    type: "email",
    deal_id: deal.id,
    description: "Send the signed order form",
    follow_up_date: isoDay(-2),
  });

  await page.goto("/");
  const overdue = page.getByRole("list", { name: "Overdue" });
  const item = overdue.getByRole("listitem").filter({ hasText: "Send the signed order form" });
  await expect(item).toContainText("2 days");
  await expect(item).toContainText("Overdue follow deal");

  await item.getByRole("link", { name: "Send the signed order form" }).click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  const entry = page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first();
  await expect(entry).toContainText("(overdue)");
  await entry.getByRole("checkbox", { name: "Done" }).check();
  await expect(entry).not.toContainText("(overdue)");

  await page.getByRole("link", { name: "Dashboard" }).click();
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await expect(followUps).toBeVisible();
  await expect(followUps.getByText("Send the signed order form")).toHaveCount(0);
});

test("edit and delete an activity", async ({ page, request }) => {
  const deal = await create(request, "deals", { name: "Notes deal", value: 8000 });

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  const log = dialog(page, "Log activity");
  await log.getByLabel("Type").selectOption("note");
  await log.getByLabel("What happened").fill("Budget is approved");
  await log.getByRole("button", { name: "Save" }).click();
  await expect(log).toBeHidden();

  const timeline = page.getByRole("list", { name: "Timeline" });
  const entry = timeline.getByRole("listitem").filter({ hasText: "Budget is approved" });
  await entry.getByRole("button", { name: "Edit" }).click();
  const edit = dialog(page, "Edit activity");
  await expect(edit.getByLabel("What happened")).toHaveValue("Budget is approved");
  await edit.getByLabel("What happened").fill("Budget is approved for next year");
  await edit.getByLabel("Type").selectOption("email");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  const edited = timeline.getByRole("listitem").filter({ hasText: "Budget is approved for next year" });
  await expect(edited).toContainText("Email");

  await edited.getByRole("button", { name: "Delete" }).click();
  const confirm = dialog(page, "Delete this email?");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText("Nothing logged yet.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nothing logged yet.")).toBeVisible();
});
