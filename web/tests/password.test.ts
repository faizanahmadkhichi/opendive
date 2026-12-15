import { expect, test } from "vitest";
import { checkPassword, hashPassword } from "../src/server/password";

test("what is kept is not the password, and only the password matches it", async () => {
  const kept = await hashPassword("correct horse");
  expect(kept).not.toContain("correct horse");
  expect(await checkPassword("correct horse", kept)).toBe(true);
  expect(await checkPassword("correct horsf", kept)).toBe(false);
});

test("the same password is kept differently each time", async () => {
  expect(await hashPassword("correct horse")).not.toBe(await hashPassword("correct horse"));
});

test("something that was never made from a password matches nothing", async () => {
  expect(await checkPassword("anything", "")).toBe(false);
  expect(await checkPassword("anything", "plain$text")).toBe(false);
});
