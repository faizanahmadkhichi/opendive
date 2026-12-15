import { expect, test } from "vitest";
import { MODELS, monthlyCost, planFor, RUN_TOKENS, tokensCost, USUAL_MODEL } from "../src/lib/skydive";

test("a run is priced by its tokens", () => {
  expect(tokensCost(USUAL_MODEL, RUN_TOKENS)).toBeCloseTo(0.111, 3);
  expect(tokensCost(MODELS[0], RUN_TOKENS)).toBeCloseTo(0.0056, 4);
});

test("a month is the hours of every week in it", () => {
  // 720 looks an hour, 2,300 tokens in and 300 out: $5.472 on the usual model.
  expect(monthlyCost(USUAL_MODEL, 1)).toBeCloseTo((5.472 * 52) / 12, 5);
  expect(monthlyCost(USUAL_MODEL, 0)).toBe(0);
});

test("the plan is the smallest with enough hours", () => {
  expect([1, 5, 5.5, 10].map((hours) => planFor(hours).name)).toEqual(["Pro 100", "Pro 100", "Pro 200", "Pro 200"]);
});
