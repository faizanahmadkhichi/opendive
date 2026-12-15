import { expect, test } from "vitest";
import { attempts, WAIT_MS, WRONG_ALLOWED } from "../src/server/attempts";

test("after too many wrong passwords an address waits, and others do not", () => {
  const tries = attempts();
  for (let i = 0; i < WRONG_ALLOWED; i++) {
    expect(tries.allowed("ada@example.com", i)).toBe(true);
    tries.failed("ada@example.com", i);
  }
  expect(tries.allowed("ada@example.com", WRONG_ALLOWED)).toBe(false);
  expect(tries.allowed("bob@example.com", WRONG_ALLOWED)).toBe(true);
  expect(tries.allowed("ada@example.com", WAIT_MS)).toBe(true);
});

test("the right password forgets the wrong ones", () => {
  const tries = attempts();
  for (let i = 0; i < WRONG_ALLOWED - 1; i++) tries.failed("ada@example.com", 0);
  tries.succeeded("ada@example.com");
  tries.failed("ada@example.com", 0);
  expect(tries.allowed("ada@example.com", 0)).toBe(true);
});
