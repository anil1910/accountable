import { expect, test } from "@playwright/test";

// End-to-end checks of the running backend, started by playwright.config.ts on
// its own database. The browser tests for each screen arrive with Phase 2.

test("the app starts on its own test database with the sample data", async ({ request }) => {
  expect((await request.get("/api/health")).ok()).toBe(true);

  const dashboard = await (await request.get("/api/dashboard")).json();
  expect(dashboard.open_count).toBeGreaterThan(0);
  expect(dashboard.monthly).toHaveLength(12);
  expect(dashboard.follow_ups.overdue.length).toBeGreaterThan(0);

  const orgs = await (await request.get("/api/organizations")).json();
  expect(orgs.length).toBeGreaterThanOrEqual(10);
});

test("a deal won through the pipeline shows on the dashboard, and deleting unlinks", async ({
  request,
}) => {
  const post = async (url: string, data: object) => {
    const response = await request.post(url, { data });
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };

  const before = await (await request.get("/api/dashboard")).json();
  const org = await post("/api/organizations", { name: "E2E Test Corp" });
  const contact = await post("/api/contacts", { name: "Erin Tester", organization_id: org.id });
  const deal = await post("/api/deals", {
    name: "E2E deal",
    value: 12500,
    stage: "Negotiation",
    organization_id: org.id,
    contact_id: contact.id,
  });
  expect(deal.probability).toBe(70);

  const won = await post(`/api/deals/${deal.id}/move`, { stage: "Won", position: 0 });
  expect(won.probability).toBe(100);

  const after = await (await request.get("/api/dashboard")).json();
  expect(after.won_this_month).toBe(before.won_this_month + 12500);
  expect(after.recent_activity[0].text).toBe("Moved from Negotiation to Won");

  expect((await request.delete(`/api/organizations/${org.id}`)).status()).toBe(204);
  const kept = await (await request.get(`/api/deals/${deal.id}`)).json();
  expect(kept.organization_id).toBeNull();
  expect(kept.contact_id).toBe(contact.id);

  // Leave the test database as we found it.
  await request.delete(`/api/deals/${deal.id}`);
  await request.delete(`/api/contacts/${contact.id}`);
});
