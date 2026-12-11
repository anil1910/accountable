import { expect, test } from "vitest";
import { deleteMessage } from "./deleteMessage";

test("an organization keeps its contacts and deals", () => {
  expect(deleteMessage("organizations", { name: "Acme", contacts: 4, deals: 2 })).toBe(
    "Its 4 contacts and 2 deals will be kept and unlinked.",
  );
});

test("one of each reads in the singular", () => {
  expect(deleteMessage("organizations", { name: "Acme", contacts: 1, deals: 0 })).toBe(
    "Its 1 contact will be kept and unlinked.",
  );
});

test("an organization with nothing linked", () => {
  expect(deleteMessage("organizations", { name: "Acme", contacts: 0, deals: 0 })).toBe(
    "Nothing else is linked to it.",
  );
});

test("a contact keeps its deals and loses its activities", () => {
  expect(deleteMessage("contacts", { name: "Ada", deals: 2, activities: 3 })).toBe(
    "Its 2 deals will be kept without a main contact. Its 3 activities will be deleted.",
  );
});

test("a deal loses its activities and stage changes", () => {
  expect(deleteMessage("deals", { name: "Fleet", activities: 1, stage_changes: 2 })).toBe(
    "Its 1 activity and 2 stage changes will be deleted.",
  );
});

test("a deal with nothing linked", () => {
  expect(deleteMessage("deals", { name: "Fleet", activities: 0, stage_changes: 0 })).toBe(
    "Nothing else is linked to it.",
  );
});
