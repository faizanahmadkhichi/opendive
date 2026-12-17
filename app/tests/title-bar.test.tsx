import { afterEach, describe, expect, it } from "vitest";
import { TitleBar } from "@/components/title-bar";
import { draw, type Drawn } from "./render";

let drawn: Drawn;
afterEach(() => drawn.remove());

async function labels(mac: boolean) {
  const nothing = () => {};
  drawn = await draw(<TitleBar mac={mac} newer="" onUpdate={nothing} onSettings={nothing} onMinimize={nothing} onClose={nothing} />);
  return [...drawn.box.querySelectorAll("button")].map((button) => button.getAttribute("aria-label"));
}

describe("the title bar", () => {
  it("has its own window buttons on Windows", async () => {
    expect(await labels(false)).toEqual(["Settings", "Minimize", "Close"]);
  });

  it("leaves the window buttons to macOS", async () => {
    expect(await labels(true)).toEqual(["Settings"]);
  });
});
