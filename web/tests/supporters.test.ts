import { afterEach, expect, test, vi } from "vitest";
import { supporters } from "../src/lib/supporters";

afterEach(() => vi.unstubAllEnvs());

test.each([
  ["12", 12],
  [" 1 ", 1],
  ["0", 0],
  ["", 0],
  ["-3", 0],
  ["many", 0],
])("SUPPORTERS=%j is %i", (written, count) => {
  vi.stubEnv("SUPPORTERS", written);
  expect(supporters()).toBe(count);
});
