import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Panel } from "@/components/panel";
import type { Ending, Progress } from "@/lib/desktop";
import { FakeDesktop, step } from "./fake-desktop";
import { click, draw, type Drawn, submit, type } from "./render";

describe("Panel", () => {
  let desktop: FakeDesktop;
  let drawn: Drawn;

  const start = async () => {
    drawn = await draw(<Panel desktop={desktop} />);
  };
  const button = (name: string) => [...drawn.box.querySelectorAll("button")].find((each) => (each.getAttribute("aria-label") ?? each.textContent)?.trim() === name)!;
  const field = () => drawn.box.querySelector<HTMLInputElement>('input[aria-label="Ask or command"]')!;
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
    expect(desktop.sent("send")).toEqual([]);
  });

  it("runs the command, lists the step and empties the box", async () => {
    await start();
    await click(button("Look at the screen"));

    await run("click 640 360");

    expect(desktop.sent("send")).toEqual(["send click 640 360"]);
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
    expect(desktop.sent("send")).toEqual([]);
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
    expect(note().textContent).toBe("Dry-run shows where it would act. Nothing is clicked or typed.");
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

  it("shows the model that goals are sent to", async () => {
    await start();

    expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("test-model");
  });

  it("shows no model when none is set up", async () => {
    desktop.modelName = "";
    await start();

    expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("");
  });

  describe("with a goal in plain words", () => {
    const tell = (progress: Progress) => act(async () => desktop.tell(progress));
    const finish = (ending: Ending) => act(async () => desktop.finish(ending));
    const fail = (reason: string) => act(async () => desktop.fail(reason));

    it("sends the words as they are and says the screen is being looked at", async () => {
      await start();

      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });

      expect(desktop.sent("send")).toEqual(["send open the settings"]);
      expect(steps()).toEqual(["Looking at the screen"]);
    });

    it("lists each step as it happens", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });

      await tell({ kind: "step", step: step("click 640 360") });
      expect(steps()).toEqual(["Click960, 540Shown"]);

      await tell({ kind: "asking", turn: 2, esc: true });
      expect(steps()).toEqual(["Click960, 540Shown", "Looking at the screen"]);
    });

    it("turns Run into Stop while the goal is worked on, and asks the app to stop", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });
      expect(button("Run")).toBeUndefined();

      await click(button("Stop"));
      await finish({ reason: "stopped" });

      expect(desktop.sent("stop")).toEqual(["stop"]);
      expect(steps()).toEqual(["Stopped"]);
      expect(button("Stop")).toBeUndefined();
      expect(button("Run")).toBeDefined();
    });

    it("says Esc stops it while the goal is worked on, and what the mode does once it has ended", async () => {
      await start();
      await run("open the settings");

      await tell({ kind: "asking", turn: 1, esc: true });
      expect(note().textContent).toBe("Press Esc to stop.");

      await finish({ reason: "shown" });
      expect(note().textContent).toBe("Dry-run shows where it would act. Nothing is clicked or typed.");
    });

    it("points at the Stop button when another program holds the Esc key", async () => {
      await start();
      await run("open the settings");

      await tell({ kind: "asking", turn: 1, esc: false });

      expect(note().textContent).toBe("Press Stop to end it.");
    });

    it("says it is stopping when Esc was pressed, and the button cannot be pressed twice", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });

      // The Rust side hears the key and tells the panel.
      await tell({ kind: "stopping" });

      expect(note().textContent).toBe("Stopping. Nothing more will be clicked or typed.");
      expect(button("Stop").disabled).toBe(true);
      expect(desktop.sent("stop")).toEqual([]);

      await finish({ reason: "stopped" });
      expect(steps()).toEqual(["Stopped"]);
      expect(note().textContent).toBe("Dry-run shows where it would act. Nothing is clicked or typed.");
    });

    it("holds the mode as it is while the goal is worked on", async () => {
      await start();

      await run("open the settings");
      expect((mode("Drive") as HTMLButtonElement).disabled).toBe(true);

      await finish({ reason: "shown" });
      expect((mode("Drive") as HTMLButtonElement).disabled).toBe(false);
    });

    it("ends with the model's own words and empties the box", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });

      await tell({ kind: "step", step: step('done "The settings are open."') });
      await finish({ reason: "done", summary: "The settings are open." });

      expect(steps()).toEqual(["The settings are open."]);
      expect(field().value).toBe("");
    });

    it("says when it gave up", async () => {
      await start();
      await run("open the settings");

      await finish({ reason: "out-of-turns" });

      expect(steps()).toEqual(["Gave up: it did not finish in the turns it has"]);
    });

    it("lists a line that was skipped, with why behind it", async () => {
      await start();
      await run("open the settings");

      await tell({ kind: "problem", line: "press enter", message: '"press" is not a command.' });

      expect(steps()).toEqual(["Skipped: press enter"]);
      expect(drawn.box.querySelector('ol[aria-label="Steps"] [title]')!.getAttribute("title")).toBe('"press" is not a command.');
    });

    it("shows why the goal failed and keeps what was written", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });

      await fail("The model could not be reached: timeout");

      expect(note().textContent).toBe("The model could not be reached: timeout");
      expect(field().value).toBe("open the settings");
      expect(steps()).toEqual([]);
      expect(button("Run")).toBeDefined();
    });

    it("looks again once a goal that touched the screen has ended", async () => {
      await start();
      await run("open the settings");

      await tell({ kind: "step", step: step("click 10 10", true) });
      expect(desktop.sent("look")).toEqual([]);

      await finish({ reason: "done", summary: "Opened." });
      expect(desktop.sent("look")).toEqual(["look"]);
    });

    it("does not look again after a goal that was only shown", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "step", step: step("click 10 10") });

      await finish({ reason: "shown" });

      expect(desktop.sent("look")).toEqual([]);
      expect(steps()).toEqual(["Click15, 15Shown"]);
    });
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
