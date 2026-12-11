import { expect, test } from "vitest";
import type { ActivityEntry, StageChangeEntry } from "../types";
import { describeEntry } from "./describe";

const activity: ActivityEntry = {
  kind: "activity",
  id: 1,
  at: "2026-12-10T10:15:00",
  type: "call",
  description: "Walked through phase 2 pricing",
  follow_up_date: null,
  done: false,
  contact_id: 4,
  contact_name: "Dana Okafor",
  deal_id: null,
  deal_name: null,
  organization_id: 2,
  organization_name: "Meridian Freight",
};

test("an activity on a contact is named after the contact, over what happened", () => {
  expect(describeEntry(activity)).toEqual({
    title: "Call with Dana Okafor",
    sub: "Walked through phase 2 pricing",
  });
});

test("an activity on a deal is named after the deal", () => {
  const note = { ...activity, type: "note" as const, contact_id: null, contact_name: null, deal_id: 9, deal_name: "Site tracking", description: "Needs CFO sign-off" };
  expect(describeEntry(note)).toEqual({ title: "Note on Site tracking", sub: "Needs CFO sign-off" });
});

test("a stage change names the deal and its organization", () => {
  const change: StageChangeEntry = {
    kind: "stage_change",
    id: 3,
    at: "2026-12-10T12:00:00",
    deal_id: 9,
    deal_name: "Fleet contract",
    organization_id: 2,
    organization_name: "Meridian Freight",
    from_stage: "Proposal",
    to_stage: "Negotiation",
    text: "Moved from Proposal to Negotiation",
  };
  expect(describeEntry(change)).toEqual({
    title: "Moved from Proposal to Negotiation",
    sub: "Fleet contract · Meridian Freight",
  });
  expect(describeEntry({ ...change, organization_name: null }).sub).toBe("Fleet contract");
});
