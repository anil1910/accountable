import { expect, test } from "vitest";
import { niceTicks } from "./ticks";

test.each([
  [240_500, [0, 100_000, 200_000, 300_000]],
  [91_000, [0, 25_000, 50_000, 75_000, 100_000]],
  [1_379_000, [0, 500_000, 1_000_000, 1_500_000]],
  [100_000, [0, 25_000, 50_000, 75_000, 100_000]],
])("%d gets round ticks that reach past it", (max, ticks) => {
  expect(niceTicks(max)).toEqual(ticks);
});

test("no revenue still draws an axis", () => {
  expect(niceTicks(0)).toEqual([0, 1]);
});
