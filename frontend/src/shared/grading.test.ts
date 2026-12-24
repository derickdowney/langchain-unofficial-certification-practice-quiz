import { expect, test } from "vitest";
import { isCorrect, percent } from "@/shared/grading";
// The backend's copy of the rule is tested against the same file.
import cases from "@/shared/grading-cases.json";

test.each(cases)("$name", ({ choices, selected, right }) => {
  expect(isCorrect(choices, selected)).toBe(right);
});

test.each([
  [8, 10, 80],
  [199, 200, 99],
  [200, 200, 100],
  [0, 0, 0],
])("%i of %i is %i%%", (correct, total, expected) => {
  expect(percent({ correct, total })).toBe(expected);
});
