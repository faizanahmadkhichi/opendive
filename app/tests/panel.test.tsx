import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Panel } from "@/components/panel";
import { FakeDesktop } from "./fake-desktop";
import { click, draw, type Drawn, submit, type } from "./render";

describe("Panel", () => {
  let desktop: FakeDesktop;
  let drawn: Drawn;

  const start = async () => {
    drawn = await draw(<Panel desktop={desktop} />);
  };
  const button = (name: string) => [...drawn.box.querySelectorAll("button")].find((each) => (each.getAttribute("aria-label") ?? each.textContent)?.trim() === name)!;
  const field = () => drawn.box.querySelector<HTMLInputElement>('input[aria-label="Command"]')!;
  const picture = () => drawn.box.querySelector<HTMLImageElement>('img[alt="Your screen"]');
  const note = () => drawn.box.querySelector("#command-note")!;
  const steps = () => [...drawn.box.querySelectorAll('ol[aria-label="Steps"] li')].map((each) => each.textContent);
  const mode = (name: string) => [...drawn.box.querySelectorAll('[role="radio"]')].find((each) => each.textContent === name)!;
  const run = async (line: string) => {
    await type(field(), line);
    await submit(drawn.box.querySelector("form")!);
  };

  beforeEach(() => {
    desktop = new FakeDesktop();
  });

  afterEach(() => drawn.remove());

  it("starts with nothing looked at, in the mode the app is in", async () => {
    desktop.current = "drive";
    await start();

    expect(picture()).toBeNull();
    expect(mode("Drive").getAttribute("aria-checked")).toBe("true");
    expect(mode("Dry-run").getAttribute("aria-checked")).toBe("false");
    expect(note().textContent).toBe("Drive uses your real mouse and keyboard.");
    expect(desktop.sent("look")).toEqual([]);
  });

  it("shows the screen, its size and how long the look took", async () => {
    await start();

    await click(button("Look at the screen"));

    expect(picture()!.src).toBe(desktop.shot.preview);
    expect(drawn.box.textContent).toContain("1280 × 720 · 38 ms");
    expect(desktop.sent("look")).toEqual(["look"]);
  });

  it("looks again from the button on the picture", async () => {
    await start();
    await click(button("Look at the screen"));

    await click(button("Look again"));

    expect(desktop.sent("look")).toEqual(["look", "look"]);
  });

  it("writes a click at the place of the picture that was clicked", async () => {
    await start();
    await click(button("Look at the screen"));
    // The 1280×720 frame, drawn 320×180 at (40, 100).
    picture()!.getBoundingClientRect = () => ({ left: 40, top: 100, width: 320, height: 180 }) as DOMRect;

    await clickAt(picture()!, 200, 190);

    expect(field().value).toBe("click 640 360");
    expect(desktop.sent("act")).toEqual([]);
  });

  it("runs the command, lists the step and empties the box", async () => {
    await start();
    await click(button("Look at the screen"));

    await run("click 640 360");

    expect(desktop.sent("act")).toEqual(["act click 640 360"]);
    expect(steps()).toEqual(["Click960, 540Shown"]);
    expect(field().value).toBe("");
  });

  it("marks on the picture where the step pointed", async () => {
    await start();
    await click(button("Look at the screen"));

    await run("click 640 360");

    const mark = drawn.box.querySelector<HTMLElement>("[data-aim]")!;
    expect(parseFloat(mark.style.left)).toBeCloseTo(50.04, 1);
    expect(parseFloat(mark.style.top)).toBeCloseTo(50.07, 1);
  });

  it("does not run an empty box", async () => {
    await start();

    await run("   ");

    expect(button("Run").disabled).toBe(true);
    expect(desktop.sent("act")).toEqual([]);
  });

  it("shows why a command was refused, and keeps what was written", async () => {
    await start();
    desktop.refusal = "Look at the screen first: this command points at a place on it.";

    await run("click 640 360");

    expect(note().textContent).toBe(desktop.refusal);
    expect(note().getAttribute("role")).toBe("alert");
    expect(field().value).toBe("click 640 360");
    expect(steps()).toEqual([]);
  });

  it("clears the refusal once a command runs", async () => {
    await start();
    desktop.refusal = "No display was found.";
    await run("click 1 1");
    desktop.refusal = "";

    await run("click 1 1");

    expect(note().getAttribute("role")).toBeNull();
    expect(note().textContent).toBe("Dry-run shows where a command would act. Nothing is clicked or typed.");
  });

  it("shows why the screen could not be looked at", async () => {
    await start();
    desktop.refusal = "The screen could not be captured: access denied";

    await click(button("Look at the screen"));

    expect(note().textContent).toBe(desktop.refusal);
    expect(picture()).toBeNull();
  });

  it("switches to Drive, tells the app and says what Drive does", async () => {
    await start();

    await click(mode("Drive"));

    expect(desktop.sent("setMode")).toEqual(["setMode drive"]);
    expect(mode("Drive").getAttribute("aria-checked")).toBe("true");
    expect(note().textContent).toBe("Drive uses your real mouse and keyboard.");
  });

  it("looks again after a step that was really performed, and not after one only shown", async () => {
    await start();
    await click(button("Look at the screen"));

    await run("click 10 10");
    expect(desktop.sent("look")).toEqual(["look"]);

    await click(mode("Drive"));
    await run("click 10 10");

    expect(desktop.sent("look")).toEqual(["look", "look"]);
    expect(steps()).toEqual(["Click15, 15Shown", "Click15, 15Done"]);
  });

  it("minimizes and closes its window", async () => {
    await start();

    await click(button("Minimize"));
    await click(button("Close"));

    expect(desktop.requests.slice(-2)).toEqual(["minimize", "close"]);
  });
});

/** A click at a place in the window, for what depends on where the pointer is. */
function clickAt(element: Element, x: number, y: number) {
  return act(async () => void element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y })));
}
