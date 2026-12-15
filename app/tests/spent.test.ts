import { describe, expect, it } from "vitest";
import { add, NOTHING, spentText } from "@/lib/spent";

describe("spentText", () => {
  it.each([
    [{ dollars: 0.000508, tokens: 0 }, "$0.000508"],
    [{ dollars: 0.0213, tokens: 0 }, "$0.0213"],
    [{ dollars: 1234.5, tokens: 0 }, "$1,234.50"],
    [{ dollars: 0, tokens: 12340 }, "12,340 tokens"],
    [{ dollars: 0.5, tokens: 1200 }, "$0.50 and 1,200 tokens"],
    [NOTHING, ""],
  ])("writes %o as %s", (spent, text) => expect(spentText(spent)).toBe(text));

  it("does not show the crumbs of adding", () => {
    expect(spentText(add({ dollars: 0.1, tokens: 0 }, { dollars: 0.2, tokens: 0 }))).toBe("$0.30");
  });
});
