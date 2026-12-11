import { describe, expect, test } from "vitest";
import { recordId } from "./recordId";

describe("recordId", () => {
  test("reads a whole positive number", () => {
    expect(recordId("12")).toBe(12);
    expect(recordId("1")).toBe(1);
  });

  test("is null for anything that can't be a record id", () => {
    for (const bad of [undefined, "", "abc", "0", "-3", "1.5", "12abc", "012", " 12"]) {
      expect(recordId(bad)).toBeNull();
    }
  });
});
