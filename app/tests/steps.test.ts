import { describe, expect, it } from "vitest";
import type { Command } from "@/lib/desktop";
import { stepPlace, stepTitle } from "@/lib/steps";
import { step } from "./fake-desktop";

const AT = { x: 1, y: 2 };

describe("stepTitle", () => {
  it.each<[Command, string]>([
    [{ kind: "move", at: AT }, "Move the pointer"],
    [{ kind: "click", at: AT, button: "left", count: 1 }, "Click"],
    [{ kind: "click", at: AT, button: "left", count: 2 }, "Double-click"],
    [{ kind: "click", at: AT, button: "left", count: 3 }, "Triple-click"],
    [{ kind: "click", at: AT, button: "right", count: 1 }, "Right click"],
    [{ kind: "click", at: AT, button: "middle", count: 2 }, "Middle double-click"],
    [{ kind: "open", name: "Google Chrome" }, "Open Google Chrome"],
    [{ kind: "open", name: `https://example.com/${"a".repeat(40)}` }, `Open https://example.com/${"a".repeat(20)}…`],
    [{ kind: "drag", from: AT, to: { x: 30, y: 40 } }, "Drag"],
    [{ kind: "scroll", at: AT, dx: 0, dy: 3 }, "Scroll down 3"],
    [{ kind: "scroll", at: AT, dx: 0, dy: -2 }, "Scroll up 2"],
    [{ kind: "scroll", at: AT, dx: 4, dy: 0 }, "Scroll right 4"],
    [{ kind: "scroll", at: AT, dx: -1, dy: 5 }, "Scroll down 5 and left 1"],
    [{ kind: "scroll", at: AT, dx: 0, dy: 0 }, "Scroll"],
    [{ kind: "type", text: "hello" }, "Type “hello”"],
    [{ kind: "key", keys: ["enter"] }, "Press Enter"],
    [{ kind: "key", keys: ["ctrl", "shift", "t"] }, "Press Ctrl+Shift+T"],
    [{ kind: "key", keys: ["alt", "f4"] }, "Press Alt+F4"],
    [{ kind: "key", keys: ["pagedown"] }, "Press Page Down"],
    [{ kind: "wait", ms: 250 }, "Wait 250 ms"],
    [{ kind: "wait", ms: 1500 }, "Wait 1.5 s"],
    [{ kind: "ask", question: "Send it?" }, "Send it?"],
    [{ kind: "ask", question: "" }, "Continue?"],
    [{ kind: "done", summary: "Opened the file" }, "Opened the file"],
    [{ kind: "done", summary: "" }, "Done"],
  ])("%j is %s", (command, title) => {
    expect(stepTitle(command)).toBe(title);
  });

  it("cuts long typed text short", () => {
    expect(stepTitle({ kind: "type", text: "a".repeat(41) })).toBe(`Type “${"a".repeat(40)}…”`);
    expect(stepTitle({ kind: "type", text: "a".repeat(40) })).toBe(`Type “${"a".repeat(40)}”`);
  });
});

describe("stepPlace", () => {
  it("is where the step acts on the screen", () => {
    expect(stepPlace(step("click 640 360"))).toBe("960, 540");
  });

  it("is empty for a step with no place", () => {
    expect(stepPlace(step('type "hi"'))).toBe("");
  });
});
