import type { Command, Step } from "@/lib/desktop";

/** The longest typed text, or name of what is opened, shown whole. */
const TEXT_SHOWN = 40;

/** A command in a few plain words: "Double-click", "Scroll down 3". */
export function stepTitle(command: Command): string {
  switch (command.kind) {
    case "move":
      return "Move the pointer";
    case "click": {
      const name = ["Click", "Double-click", "Triple-click"][command.count - 1] ?? "Click";
      return command.button === "left" ? name : `${command.button === "right" ? "Right" : "Middle"} ${name.toLowerCase()}`;
    }
    case "drag":
      return "Drag";
    case "scroll": {
      const parts = [turn(command.dy, "down", "up"), turn(command.dx, "right", "left")].filter(Boolean);
      return parts.length ? `Scroll ${parts.join(" and ")}` : "Scroll";
    }
    case "type":
      return `Type “${shortened(command.text)}”`;
    case "open":
      return `Open ${shortened(command.name)}`;
    case "key":
      return `Press ${command.keys.map(keyName).join("+")}`;
    case "wait":
      return command.ms >= 1000 ? `Wait ${command.ms / 1000} s` : `Wait ${command.ms} ms`;
    case "ask":
      return command.question || "Continue?";
    case "done":
      return command.summary || "Done";
  }
}

function shortened(text: string): string {
  return text.length > TEXT_SHOWN ? `${text.slice(0, TEXT_SHOWN)}…` : text;
}

/** A key as it is printed on a keyboard: "Ctrl", "Page Up", "T". */
function keyName(key: string): string {
  if (key === "pageup") return "Page Up";
  if (key === "pagedown") return "Page Down";
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function turn(notches: number, forward: string, back: string): string {
  return notches === 0 ? "" : `${notches > 0 ? forward : back} ${Math.abs(notches)}`;
}

/** Where a step acts on the screen, or nothing for a step with no place. */
export function stepPlace(step: Step): string {
  return step.at ? `${step.at.x}, ${step.at.y}` : "";
}
