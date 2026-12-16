import { describe, expect, it } from "vitest";
import { messageOf } from "@/lib/desktop";

describe("messageOf", () => {
  it("is the sentence the Rust side refused with", () => {
    expect(messageOf("No display was found.")).toBe("No display was found.");
  });

  it("is an error's message", () => {
    expect(messageOf(new Error("The window is gone."))).toBe("The window is gone.");
  });

  it("is a plain sentence for anything else", () => {
    for (const odd of ["", undefined, null, 42, {}, new Error("")]) {
      expect(messageOf(odd)).toBe("It failed without saying why. The log in the settings may tell.");
    }
  });
});
