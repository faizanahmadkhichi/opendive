import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Panel } from "@/components/panel";
import type { Ending, Progress } from "@/lib/desktop";
import { FakeDesktop, step } from "./fake-desktop";
import { click, draw, type Drawn, pick, submit, type } from "./render";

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

  it("has the picture only in dry-run, and not an old one when it comes back", async () => {
    await start();
    await click(button("Look at the screen"));

    await click(mode("Drive"));
    expect(picture()).toBeNull();
    expect(button("Look at the screen")).toBeUndefined();

    await click(mode("Dry-run"));
    expect(picture()).toBeNull();
    expect(button("Look at the screen")).toBeDefined();
  });

  it("marks on a new picture where a command would act, and takes none in Drive", async () => {
    await start();

    await run("click 10 10");
    expect(desktop.sent("look")).toEqual(["look"]);
    expect(picture()).not.toBeNull();
    expect(drawn.box.querySelector("[data-aim]")).not.toBeNull();

    await click(mode("Drive"));
    await run("click 10 10");
    expect(desktop.sent("look")).toEqual(["look"]);
    expect(steps()).toEqual(["Click15, 15Shown", "Click15, 15Done"]);
  });

  it("shows the model that goals are sent to", async () => {
    await start();

    expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("test-model");
  });

  it("shows no model when none is set up", async () => {
    desktop.modelName = "";
    await start();

    expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("Add a model");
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
      expect(steps()).toEqual(["open the settings", "Looking at the screen"]);
    });

    it("moves the goal into the list once the model is asked, and frees the box", async () => {
      await start();
      await run("open the settings");
      expect(field().value).toBe("open the settings");

      await tell({ kind: "asking", turn: 1, esc: true });

      expect(field().value).toBe("");
      expect(field().placeholder).toBe("Say what to change");
      expect(steps()[0]).toBe("open the settings");
    });

    it("lists each step as it happens", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });

      await tell({ kind: "step", step: step("click 640 360") });
      expect(steps()).toEqual(["open the settings", "Click960, 540Shown"]);

      await tell({ kind: "asking", turn: 2, esc: true });
      expect(steps()).toEqual(["open the settings", "Click960, 540Shown", "Looking at the screen"]);
    });

    it("shows Stop while the goal is worked on, and asks the app to stop", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });
      expect(button("Run")).toBeUndefined();

      await click(button("Stop"));
      await finish({ reason: "stopped" });

      expect(desktop.sent("stop")).toEqual(["stop"]);
      expect(steps()).toEqual(["open the settings", "Stopped"]);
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
      expect(steps()).toEqual(["open the settings", "Stopped"]);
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

      expect(steps()).toEqual(["open the settings", "The settings are open."]);
      expect(field().value).toBe("");
    });

    it("says when it gave up", async () => {
      await start();
      await run("open the settings");

      await finish({ reason: "out-of-turns" });

      expect(steps()).toEqual(["Gave up: it did not finish in the turns it has"]);
      expect(field().value).toBe("");
    });

    it("lists a line that was skipped, with why under it", async () => {
      await start();
      await run("open the settings");

      await tell({ kind: "problem", line: "press enter", message: '"press" is not a command.' });

      expect(steps()).toEqual(['Skipped: press enter"press" is not a command.']);
    });

    it("shows why the goal failed and puts it back in the box", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });

      await fail("The model could not be reached: timeout");

      expect(note().textContent).toBe("The model could not be reached: timeout");
      expect(field().value).toBe("open the settings");
      expect(steps()).toEqual(["open the settings"]);
      expect(button("Run")).toBeDefined();
    });

    it("says it is waiting while the person has the mouse, until the screen is looked at again", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });
      await tell({ kind: "step", step: step("click 640 360", true) });

      await tell({ kind: "waiting" });
      expect(steps()).toEqual(["open the settings", "Click960, 540Done", "Waiting while you use the mouse"]);

      await tell({ kind: "asking", turn: 2, esc: true });
      expect(steps()).toEqual(["open the settings", "Click960, 540Done", "Looking at the screen"]);
    });

    it("says more to the goal being worked on, and lists it", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });
      await tell({ kind: "step", step: step("click 640 360") });

      await run("use the menu instead");

      expect(desktop.sent("steer")).toEqual(["steer use the menu instead"]);
      expect(desktop.sent("send")).toEqual(["send open the settings"]);
      expect(steps()).toEqual(["open the settings", "Click960, 540Shown", "use the menu instead"]);
      expect(field().value).toBe("");
      expect(button("Stop")).toBeDefined();
    });

    it("sends what is written with the Say button while the goal is worked on", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });
      expect(button("Say").disabled).toBe(true);

      await type(field(), "use the menu instead");

      expect(button("Say").disabled).toBe(false);
      expect(button("Say").getAttribute("type")).toBe("submit");
    });

    it("keeps what was said in the box when the goal ended in that moment", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });
      // The goal has ended on the other side, and the panel has not been told yet.
      desktop.steer = (line) => {
        desktop.requests.push(`steer ${line}`);
        return Promise.resolve(false);
      };

      await run("use the menu instead");

      expect(field().value).toBe("use the menu instead");
      expect(steps()).toEqual(["open the settings", "Looking at the screen"]);
    });

    it("keeps what was being written for the next goal when this one ends", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });
      await type(field(), "then close it");

      await finish({ reason: "done", summary: "Opened." });

      expect(field().value).toBe("then close it");
    });

    it("holds the box until the model is first asked", async () => {
      await start();

      await run("open the settings");
      await type(field(), "something else");
      await submit(drawn.box.querySelector("form")!);

      expect(desktop.sent("send")).toEqual(["send open the settings"]);
      expect(desktop.sent("steer")).toEqual([]);
    });

    describe("what it costs", () => {
      const pay = (cents: number, all: number) => tell({ kind: "spent", spent: { dollars: cents / 100, tokens: 0 }, total: { dollars: all / 100, tokens: 0 } });

      it("is added up while the goal is worked on, and listed with the total once it ends", async () => {
        await start();
        await run("open the settings");
        await tell({ kind: "asking", turn: 1, esc: true });
        expect(note().textContent).toBe("Press Esc to stop.");

        await pay(1.2, 101.2);
        expect(note().textContent).toBe("Press Esc to stop. Spent $0.012 so far.");
        await pay(0.8, 102);
        expect(note().textContent).toBe("Press Esc to stop. Spent $0.02 so far.");
        await finish({ reason: "done", summary: "Opened." });

        expect(steps().at(-1)).toBe("Spent $0.02 · $1.02 in all");
      });

      it("is listed for a goal that failed, and starts again with the next one", async () => {
        await start();
        // Writing down what was said before the goal is not part of what the goal cost.
        await pay(50, 50);
        await run("open the settings");
        await tell({ kind: "asking", turn: 1, esc: true });
        await pay(1, 51);
        await act(async () => desktop.fail("The model could not be reached."));
        expect(steps().at(-1)).toBe("Spent $0.01 · $0.51 in all");

        await run("open the settings");
        await tell({ kind: "asking", turn: 1, esc: true });
        await pay(2, 53);
        await finish({ reason: "stopped" });
        expect(steps().at(-1)).toBe("Spent $0.02 · $0.53 in all");
      });

      it("is not mentioned when the provider does not say", async () => {
        await start();
        await run("open the settings");
        await tell({ kind: "asking", turn: 1, esc: true });

        await finish({ reason: "stopped" });

        expect(steps()).toEqual(["open the settings", "Stopped"]);
      });
    });

    describe("when a step is risky", () => {
      const answers = () => drawn.box.querySelector('[role="group"][aria-label="Answer"]');
      const askFirst = async () => {
        await start();
        await run("write to Dana");
        await tell({ kind: "asking", turn: 1, esc: true });
        await tell({ kind: "approval", id: 7, question: "Click “Send” in Mail?" });
      };

      it("says what is about to happen, and that it waits", async () => {
        await askFirst();

        expect(steps()).toEqual(["write to Dana", "Click “Send” in Mail?", "Waiting for your approval"]);
        expect(answers()).not.toBeNull();
        expect(desktop.sent("approve")).toEqual([]);
      });

      it("lets that one step go ahead with Yes", async () => {
        await askFirst();
        await click(button("Yes"));

        expect(desktop.sent("approve")).toEqual(["approve 7"]);
        expect(desktop.sent("steer")).toEqual([]);
        expect(steps()).toEqual(["write to Dana", "Click “Send” in Mail?", "Yes"]);
        expect(answers()).toBeNull();

        await tell({ kind: "approval", id: 8, question: "Click “Send” in Mail?" });
        expect(answers()).not.toBeNull();
        expect(desktop.sent("approve")).toEqual(["approve 7"]);
      });

      it("takes No, or anything else that is written, as a no", async () => {
        await askFirst();
        await click(button("No"));
        expect(desktop.sent("steer")).toEqual(["steer No"]);
        expect(answers()).toBeNull();

        await tell({ kind: "approval", id: 8, question: "Click “Send” in Mail?" });
        await run("yes, but add Sam first");
        expect(desktop.sent("steer")).toEqual(["steer No", "steer yes, but add Sam first"]);
        expect(desktop.sent("approve")).toEqual([]);
      });

      it("takes a yes that is written, and leaves one that is only heard", async () => {
        await askFirst();
        await click(button("Talk"));
        await act(async () => desktop.say("Yes."));
        expect(desktop.sent("approve")).toEqual([]);
        expect(desktop.sent("steer")).toEqual([]);
        expect(note().textContent).toBe("Press Yes to allow it.");

        await run("yes");
        expect(desktop.sent("approve")).toEqual(["approve 7"]);
        expect(field().value).toBe("");
      });

      it("offers nothing once it is stopping", async () => {
        await askFirst();
        await tell({ kind: "stopping" });
        expect(answers()).toBeNull();
      });
    });

    describe("when it asks something", () => {
      const answers = () => drawn.box.querySelector('[role="group"][aria-label="Answer"]');
      const askFirst = async () => {
        await start();
        await run("write to Dana");
        await tell({ kind: "asking", turn: 1, esc: true });
        await tell({ kind: "step", step: step('ask "Send this email to Dana?"', true) });
      };

      it("lists the question whole and offers Yes and No", async () => {
        await askFirst();

        expect(steps()).toEqual(["write to Dana", "Send this email to Dana?"]);
        expect(button("Yes")).toBeDefined();
        expect(button("No")).toBeDefined();
      });

      it.each(["Yes", "No"])("says %s to the goal, once", async (answer) => {
        await askFirst();

        await click(button(answer));

        expect(desktop.sent("steer")).toEqual([`steer ${answer}`]);
        expect(steps()).toEqual(["write to Dana", "Send this email to Dana?", answer]);
        expect(answers()).toBeNull();
      });

      it("takes an answer written in the box, and keeps what is written there when a button is pressed", async () => {
        await askFirst();
        await run("not yet, add Sam first");
        expect(desktop.sent("steer")).toEqual(["steer not yet, add Sam first"]);
        expect(answers()).toBeNull();

        await tell({ kind: "step", step: step('ask "Send it now?"', true) });
        await type(field(), "thanks");
        await click(button("Yes"));

        expect(field().value).toBe("thanks");
      });

      it("offers nothing in dry-run, or once the goal has ended or is stopping", async () => {
        await askFirst();
        await tell({ kind: "stopping" });
        expect(answers()).toBeNull();
        await finish({ reason: "stopped" });
        expect(answers()).toBeNull();

        await run("write to Dana");
        await tell({ kind: "asking", turn: 1, esc: true });
        await tell({ kind: "step", step: step('ask "Send this email to Dana?"') });
        expect(answers()).toBeNull();
      });

      it("does not look at the screen again for a question alone", async () => {
        await askFirst();

        await finish({ reason: "stopped" });

        expect(desktop.sent("look")).toEqual([]);
      });
    });

    it("marks where a goal would have acted once it was shown", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "step", step: step("click 10 10") });
      expect(desktop.sent("look")).toEqual([]);

      await finish({ reason: "shown" });

      expect(desktop.sent("look")).toEqual(["look"]);
      expect(drawn.box.querySelector("[data-aim]")).not.toBeNull();
      expect(steps()).toEqual(["Click15, 15Shown"]);
    });
  });

  describe("with the microphone", () => {
    const microphone = () => button("Talk");
    const key = (kind: string, init: KeyboardEventInit) => act(async () => void window.dispatchEvent(new KeyboardEvent(kind, { bubbles: true, cancelable: true, ...init })));
    const ctrlSpace = (init: KeyboardEventInit = {}) => key("keydown", { code: "Space", key: " ", ctrlKey: true, ...init });
    const say = (words: string) => act(async () => desktop.say(words));
    const tell = (progress: Progress) => act(async () => desktop.tell(progress));
    const heard = () => desktop.requests.filter((request) => request === "listen" || request === "stopListening");
    const DRY_RUN = "Dry-run shows where it would act. Nothing is clicked or typed.";

    it("listens from one press of its button, with nothing held", async () => {
      await start();

      await click(microphone());

      expect(heard()).toEqual(["listen"]);
      expect(microphone().getAttribute("aria-pressed")).toBe("true");
      expect(note().textContent).toBe(`Listening. ${DRY_RUN}`);
    });

    it("sends what was said as a goal, with nothing pressed, and goes on listening", async () => {
      await start();
      await click(microphone());

      await say("turn on dark mode");

      expect(desktop.sent("send")).toEqual(["send turn on dark mode"]);
      expect(field().value).toBe("");
      expect(heard()).toEqual(["listen"]);
      expect(microphone().getAttribute("aria-pressed")).toBe("true");

      await tell({ kind: "asking", turn: 1, esc: true });
      expect(steps()[0]).toBe("turn on dark mode");
      expect(note().textContent).toBe("Listening. Press Esc to stop.");
    });

    it("leaves alone what is being written when a goal is said", async () => {
      await start();
      await type(field(), "click 1 2");
      await click(microphone());

      await say("turn on dark mode");
      await tell({ kind: "asking", turn: 1, esc: true });

      expect(desktop.sent("send")).toEqual(["send turn on dark mode"]);
      expect(field().value).toBe("click 1 2");
    });

    it("says while the words are being written down", async () => {
      await start();
      await click(microphone());

      await tell({ kind: "writing" });

      expect(note().textContent).toBe("Writing down what you said.");
      expect(microphone().getAttribute("aria-pressed")).toBe("true");
      expect(microphone().disabled).toBe(false);
    });

    it("says what is said to the goal being worked on, as an answer too", async () => {
      desktop.current = "drive";
      await start();
      await click(microphone());
      await say("delete the old file");
      await tell({ kind: "asking", turn: 1, esc: true });
      await tell({ kind: "step", step: step('ask "Delete it for good?"', true) });
      expect(button("Yes")).toBeDefined();

      await say("yes");

      expect(desktop.sent("steer")).toEqual(["steer yes"]);
      expect(desktop.sent("send")).toEqual(["send delete the old file"]);
      expect(steps().at(-1)).toBe("yes");
      expect(button("Yes")).toBeUndefined();
    });

    it("writes the words in the box when the goal ended in that moment", async () => {
      await start();
      await run("open the settings");
      await tell({ kind: "asking", turn: 1, esc: true });
      await click(microphone());
      // The goal has ended on the other side, and the panel has not been told yet.
      desktop.finish({ reason: "done", summary: "Done" });

      await say("use the menu instead");

      expect(desktop.sent("steer")).toEqual(["steer use the menu instead"]);
      expect(field().value).toBe("use the menu instead");
    });

    it("writes the words in the box while the model has not been asked about a goal yet", async () => {
      await start();
      await run("open the settings");
      await click(microphone());

      await say("and the display page");

      expect(desktop.sent("send")).toEqual(["send open the settings"]);
      expect(desktop.sent("steer")).toEqual([]);
      expect(field().value).toBe("open the settings and the display page");
    });

    it("does nothing with a sound that had no words in it", async () => {
      await start();
      await click(microphone());

      await say("");

      expect(desktop.sent("send")).toEqual([]);
      expect(note().textContent).toBe(`Listening. ${DRY_RUN}`);
    });

    it("stops listening from the next press, and does nothing with what comes after", async () => {
      await start();
      await click(microphone());

      await click(microphone());
      // What was being written down when it was closed.
      await say("turn on dark mode");

      expect(heard()).toEqual(["listen", "stopListening"]);
      expect(microphone().getAttribute("aria-pressed")).toBe("false");
      expect(desktop.sent("send")).toEqual([]);
      expect(note().textContent).toBe(DRY_RUN);
    });

    it("says at once why the microphone could not be opened", async () => {
      desktop.noMicrophone = "No microphone was found.";
      await start();

      await click(microphone());

      expect(note().textContent).toBe("No microphone was found.");
      expect(note().getAttribute("role")).toBe("alert");
      expect(microphone().getAttribute("aria-pressed")).toBe("false");

      // The next press tries again: there is nothing open to close.
      await click(microphone());
      expect(heard()).toEqual(["listen", "listen"]);
    });

    describe("when the voice file is not on this computer", () => {
      const offer = () => document.querySelector('[aria-label="Voice download"]');

      it("asks before anything is downloaded, and keeps the microphone closed", async () => {
        desktop.noVoice = true;
        await start();
        expect(offer()).toBeNull();

        await click(microphone());

        expect(offer()!.textContent).toContain("Whisper speech model, 60 MB.");
        expect(microphone().getAttribute("aria-pressed")).toBe("false");
        expect(note().textContent).toBe(DRY_RUN);
        expect(desktop.sent("getVoice")).toEqual([]);

        await click(button("Not now"));

        expect(offer()).toBeNull();
        expect(desktop.sent("getVoice")).toEqual([]);
      });

      it("shows how far the download is, and does not open the microphone by itself after it", async () => {
        desktop.noVoice = true;
        await start();
        await click(microphone());

        await click(button("Download"));
        await tell({ kind: "fetching", percent: 42 });

        expect(offer()!.textContent).toContain("Downloading Whisper: 42%");
        // The microphone has nothing to do until it is here.
        await click(microphone());
        expect(heard()).toEqual(["listen"]);

        await act(async () => desktop.voiceCame());

        expect(offer()).toBeNull();
        expect(steps()).toEqual(["Voice is ready. Press the microphone to talk."]);
        expect(heard()).toEqual(["listen"]);

        await click(microphone());
        expect(microphone().getAttribute("aria-pressed")).toBe("true");
      });

      it("is gone as soon as it is cancelled, and can be started again", async () => {
        desktop.noVoice = true;
        await start();
        await click(microphone());
        await click(button("Download"));

        await click(button("Cancel"));

        expect(desktop.sent("cancelVoice")).toEqual(["cancelVoice"]);
        expect(offer()).toBeNull();
        await act(async () => desktop.voiceFailed("The voice download did not finish: no connection"));
        expect(note().textContent).toBe(DRY_RUN);
        expect(steps()).toEqual([]);

        await click(microphone());
        await click(button("Download"));
        expect(offer()!.textContent).toContain("Downloading Whisper: 0%");
      });

      it("says why the download did not finish", async () => {
        desktop.noVoice = true;
        await start();
        await click(microphone());
        await click(button("Download"));

        await act(async () => desktop.voiceFailed("The voice download did not finish: no connection"));

        expect(offer()).toBeNull();
        expect(note().textContent).toBe("The voice download did not finish: no connection");
      });

      it("leaves the box to be written in while it downloads", async () => {
        desktop.noVoice = true;
        await start();
        await click(microphone());
        await click(button("Download"));

        await type(field(), "turn on dark mode");
        await click(button("Run"));

        expect(desktop.sent("send")).toEqual(["send turn on dark mode"]);
      });
    });

    it("shows why the words could not be written down, and goes on listening", async () => {
      await start();
      await click(microphone());
      await tell({ kind: "writing" });

      await tell({ kind: "unheard", message: "The model could not be reached: timeout" });

      expect(note().textContent).toBe("The model could not be reached: timeout");
      expect(microphone().getAttribute("aria-pressed")).toBe("true");
      expect(desktop.sent("send")).toEqual([]);
    });

    it("listens from one press of Ctrl+Space, anywhere in the window, until the next", async () => {
      await start();

      await ctrlSpace();
      // A key that is held says so again and again.
      await ctrlSpace({ repeat: true });
      await key("keyup", { code: "Space", key: " ", ctrlKey: true });
      await key("keyup", { code: "ControlLeft", key: "Control" });
      await act(async () => void window.dispatchEvent(new Event("blur")));
      expect(heard()).toEqual(["listen"]);
      expect(microphone().getAttribute("aria-pressed")).toBe("true");

      await ctrlSpace();

      expect(heard()).toEqual(["listen", "stopListening"]);
    });

    it("leaves Space alone when Ctrl is not held, or when another key is held with it", async () => {
      await start();

      await key("keydown", { code: "Space", key: " " });
      await ctrlSpace({ shiftKey: true });

      expect(heard()).toEqual([]);
    });
  });

  describe("with the settings of the model", () => {
    const open = () => click(drawn.box.querySelector("[data-model]")!);
    const settings = () => drawn.box.querySelector('section[aria-label="Model settings"]');
    const labelled = (name: string) => {
      const label = [...drawn.box.querySelectorAll("label")].find((each) => each.textContent?.trim() === name)!;
      return drawn.box.querySelector<HTMLInputElement>(`[id="${label.htmlFor}"]`)!;
    };
    const models = () => labelled("Model") as unknown as HTMLSelectElement;
    const customModel = () => drawn.box.querySelector<HTMLInputElement>('[aria-label="Model name"]');
    const provider = (name: string) => [...drawn.box.querySelectorAll('[aria-label="Provider"] [role="radio"]')].find((each) => each.textContent === name) as HTMLButtonElement;
    const save = () => submit(settings()!.querySelector("form")!);
    const settingsNote = () => drawn.box.querySelector("#settings-note")!;

    it("opens from the model's name, in place of the rest of the window", async () => {
      await start();

      await open();

      expect(settings()).not.toBeNull();
      expect(field().closest(".hidden")).not.toBeNull();
      expect(settingsNote().textContent).toBe("The key is kept on this computer and sent only to the provider.");
    });

    it("shows everything spent so far, once there is any", async () => {
      await start();
      await open();
      expect(settings()!.textContent).not.toContain("Spent");
      await click(button("Back"));

      desktop.total = { dollars: 1.0234, tokens: 1200 };
      await open();

      expect(settings()!.textContent).toContain("Spent through opendive on this computer: $1.0234 and 1,200 tokens.");
    });

    it("starts empty when nothing is saved, and cannot be saved without a key", async () => {
      desktop.modelName = "";
      await start();

      await open();

      expect(provider("OpenRouter").getAttribute("aria-checked")).toBe("true");
      expect(labelled("Key").value).toBe("");
      expect(labelled("Key").placeholder).toBe("Paste your key");
      expect(models().value).toBe("");
      expect(models().options[0].textContent).toBe("Custom");
      expect(customModel()).toBeNull();
      expect(button("Save").disabled).toBe(true);
      expect(button("Forget")).toBeUndefined();
    });

    it("shows what is saved, and of the key only how it ends", async () => {
      desktop.saved = { provider: "openai", model: "some-model", keyEnd: "6789", address: "" };
      await start();

      await open();

      expect(provider("OpenAI").getAttribute("aria-checked")).toBe("true");
      expect(models().value).toBe("custom");
      expect(customModel()!.value).toBe("some-model");
      expect(labelled("Key").type).toBe("password");
      expect(labelled("Key").value).toBe("");
      expect(labelled("Key").placeholder).toBe("Saved, ends in 6789");
      expect(drawn.box.textContent).toContain("From platform.openai.com/api-keys");
    });

    it("saves the provider, the key and the model, and goes back to show the model in use", async () => {
      desktop.modelName = "";
      await start();
      await open();

      await click(provider("OpenAI"));
      await type(labelled("Key"), "sk-test-0123456789");
      await pick(models(), "custom");
      await type(customModel()!, "some-model");
      await save();

      expect(desktop.sent("saveSettings")).toEqual(["saveSettings openai"]);
      expect(desktop.savedKey).toBe("sk-test-0123456789");
      expect(desktop.saved).toEqual({ provider: "openai", model: "some-model", keyEnd: "6789", address: "" });
      expect(settings()).toBeNull();
      expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("some-model");
    });

    it("shows the provider's usual model when none is named", async () => {
      desktop.modelName = "";
      await start();
      await open();

      await type(labelled("Key"), "or-test-0123456789");
      await save();

      expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("usual-openrouter-model");
    });

    it("changes the model alone, keeping the key that is saved", async () => {
      desktop.saved = { provider: "openai", model: "", keyEnd: "6789", address: "" };
      desktop.savedKey = "sk-test-0123456789";
      await start();
      await open();

      await pick(models(), "gpt-6.3-astra");
      await save();

      expect(desktop.savedKey).toBe("sk-test-0123456789");
      expect(desktop.saved!.model).toBe("gpt-6.3-astra");
    });

    it("shows a saved model that is in the list as picked there", async () => {
      desktop.saved = { provider: "openrouter", model: "anthropic/claude-opus-5.5", keyEnd: "6789", address: "" };
      await start();

      await open();

      expect(models().value).toBe("anthropic/claude-opus-5.5");
      expect(customModel()).toBeNull();
    });

    it("cannot be saved with a custom model that has no name", async () => {
      desktop.saved = { provider: "openai", model: "", keyEnd: "6789", address: "" };
      await start();
      await open();

      await pick(models(), "custom");

      expect(button("Save").disabled).toBe(true);
      await save();
      expect(desktop.sent("saveSettings")).toEqual([]);
    });

    it("does not carry a model from one provider to the other", async () => {
      desktop.saved = { provider: "openai", model: "gpt-6.3-astra", keyEnd: "6789", address: "" };
      await start();
      await open();

      await click(provider("OpenRouter"));
      expect(models().value).toBe("");

      await click(provider("OpenAI"));
      expect(models().value).toBe("gpt-6.3-astra");
    });

    it("asks for a key again when the provider is changed", async () => {
      desktop.saved = { provider: "openai", model: "", keyEnd: "6789", address: "" };
      desktop.savedKey = "sk-test-0123456789";
      await start();
      await open();

      await click(provider("OpenRouter"));

      expect(labelled("Key").placeholder).toBe("Paste your key");
      expect(button("Save").disabled).toBe(true);
      await save();
      expect(desktop.sent("saveSettings")).toEqual([]);
    });

    it("forgets what is saved, and says a model is to be added", async () => {
      desktop.saved = { provider: "openai", model: "", keyEnd: "6789", address: "" };
      desktop.savedKey = "sk-test-0123456789";
      await start();
      await open();

      await click(button("Forget"));

      expect(desktop.sent("forgetSettings")).toEqual(["forgetSettings"]);
      expect(settings()).toBeNull();
      expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("Add a model");
    });

    it("shows why it could not be saved, and stays open with what was written", async () => {
      desktop.noSaving = "The settings could not be saved: the disk is full";
      await start();
      await open();
      await type(labelled("Key"), "sk-test-0123456789");

      await save();

      expect(settingsNote().textContent).toBe("The settings could not be saved: the disk is full");
      expect(settingsNote().getAttribute("role")).toBe("alert");
      expect(labelled("Key").value).toBe("sk-test-0123456789");
      expect(button("Save").disabled).toBe(false);
    });

    describe("for a ChatGPT subscription", () => {
      const READY = {
        state: "ready" as const,
        models: [
          { value: "first", label: "First" },
          { value: "second", label: "Second" },
        ],
      };
      const choose = async () => {
        await start();
        await open();
        await click(provider("ChatGPT"));
      };
      const status = () => settings()!.querySelector('[role="status"]')!;

      it("asks for no key, and says where the pictures and the voice go", async () => {
        desktop.codex = READY;

        await choose();

        expect([...settings()!.querySelectorAll("label")].map((label) => label.textContent?.trim())).toEqual(["Model"]);
        expect(status().textContent).toBe("Codex is signed in with ChatGPT. No key is needed.");
        expect(settingsNote().textContent).toContain("go to OpenAI through Codex");
        expect(settingsNote().textContent).toContain("What you say is written down on this computer.");
      });

      it("asks Codex only once its provider is chosen, and cannot be saved until it answers", async () => {
        desktop.codex = null;
        await start();
        await open();
        expect(desktop.sent("codexState")).toEqual([]);

        await click(provider("ChatGPT"));

        expect(desktop.sent("codexState")).toEqual(["codexState"]);
        expect(status().textContent).toBe("Looking for Codex.");
        expect(button("Save").disabled).toBe(true);
      });

      it("says what to do when Codex is not ready, and looks again when asked", async () => {
        desktop.codex = { state: "missing" };
        await choose();
        expect(status().textContent).toContain("npm install -g @openai/codex");
        expect(button("Save").disabled).toBe(true);

        desktop.codex = { state: "signed-out" };
        await click(button("Check again"));
        expect(status().textContent).toContain("not signed in");
        expect(status().textContent).toContain("codex login");

        desktop.codex = { state: "other-account" };
        await click(button("Check again"));
        expect(status().textContent).toContain("paid for by use");
        expect(button("Save").disabled).toBe(true);

        desktop.codex = { state: "failed", message: "It ended by itself." };
        await click(button("Check again"));
        expect(status().textContent).toBe("It ended by itself.");

        desktop.codex = READY;
        await click(button("Check again"));
        expect(button("Check again")).toBeUndefined();
        expect(button("Save").disabled).toBe(false);
      });

      it("offers the models of the plan, and saves the one picked", async () => {
        desktop.codex = READY;
        await choose();
        expect([...models().options].map((option) => option.textContent)).toEqual(["First (the usual one)", "Second"]);

        await pick(models(), "second");
        await save();

        expect(desktop.saved).toEqual({ provider: "chatgpt", model: "second", keyEnd: "", address: "" });
        expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("second");
      });

      it("goes back to the usual model when the plan no longer offers the saved one", async () => {
        desktop.codex = READY;
        desktop.saved = { provider: "chatgpt", model: "gone", keyEnd: "", address: "" };
        await start();
        await open();
        expect(models().value).toBe("");

        await save();

        expect(desktop.saved.model).toBe("");
        expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("ChatGPT");
      });

      it("does not show what was spent on keys", async () => {
        desktop.codex = READY;
        desktop.total = { dollars: 1.0234, tokens: 0 };

        await choose();

        expect(settings()!.textContent).not.toContain("Spent");
      });
    });

    describe("for Ollama", () => {
      const choose = async () => {
        await start();
        await open();
        await click(provider("Ollama"));
      };
      const status = () => settings()!.querySelector('[role="status"]')!;
      const READY = { state: "ready" as const, models: [{ value: "sees:4b", label: "sees:4b" }, { value: "sees:8b", label: "sees:8b" }] };

      it("asks for no key and saves the model picked", async () => {
        desktop.ollama = READY;
        await choose();
        expect([...settings()!.querySelectorAll("label")].map((label) => label.textContent?.trim())).toEqual(["Model"]);
        expect([...models().options].map((option) => option.textContent)).toEqual(["sees:4b", "sees:8b"]);
        expect(settingsNote().textContent).toContain("stay on this computer");
        expect(settingsNote().textContent).toContain("What you say is written down on this computer.");

        await pick(models(), "sees:8b");
        await save();

        expect(desktop.saved).toEqual({ provider: "ollama", model: "sees:8b", keyEnd: "", address: "" });
        expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("sees:8b");
      });

      it("saves the first model by name when none was picked, or the saved one is gone", async () => {
        desktop.ollama = READY;
        desktop.saved = { provider: "ollama", model: "gone:4b", keyEnd: "", address: "" };
        await start();
        await open();

        await save();

        expect(desktop.saved.model).toBe("sees:4b");
      });

      it("says what to do when it is not ready, and looks again when asked", async () => {
        await choose();
        expect(status().textContent).toContain("Ollama is not running.");
        expect(button("Save").disabled).toBe(true);

        desktop.ollama = { state: "no-models" };
        await click(button("Check again"));
        expect(status().textContent).toContain("ollama pull");
        expect(button("Save").disabled).toBe(true);

        desktop.ollama = READY;
        await click(button("Check again"));
        expect(button("Check again")).toBeUndefined();
        expect(button("Save").disabled).toBe(false);
      });
    });

    describe("for a server of one's own", () => {
      const ADDRESS = "http://localhost:1234/v1";

      it("needs an address and a model, and no key", async () => {
        await start();
        await open();
        await click(provider("Server"));
        expect(labelled("Key").placeholder).toBe("Only if it wants one");
        expect(button("Save").disabled).toBe(true);

        await type(labelled("Address"), ADDRESS);
        expect(button("Save").disabled).toBe(true);
        await type(labelled("Model"), "local-model");
        await save();

        expect(desktop.saved).toEqual({ provider: "server", model: "local-model", keyEnd: "", address: ADDRESS });
        expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("local-model");
      });

      it("shows what is saved, and its key only for its own address", async () => {
        desktop.saved = { provider: "server", model: "local-model", keyEnd: "6789", address: ADDRESS };
        await start();
        await open();
        expect(labelled("Address").value).toBe(ADDRESS);
        expect(labelled("Model").value).toBe("local-model");
        expect(labelled("Key").placeholder).toBe("Saved, ends in 6789");

        await type(labelled("Address"), "https://elsewhere.example.com/v1");

        expect(labelled("Key").placeholder).toBe("Only if it wants one");
      });

      it("does not show what was spent on keys, and does not give its model to another provider", async () => {
        desktop.total = { dollars: 1.0234, tokens: 0 };
        desktop.saved = { provider: "server", model: "local-model", keyEnd: "", address: ADDRESS };
        await start();
        await open();
        expect(settings()!.textContent).not.toContain("Spent");

        await click(provider("OpenRouter"));

        expect(settings()!.textContent).toContain("Spent");
        expect(models().value).toBe("");
      });
    });

    it("goes back without saving anything", async () => {
      await start();
      await open();
      await type(labelled("Key"), "sk-test-0123456789");

      await click(button("Back"));

      expect(settings()).toBeNull();
      expect(desktop.sent("saveSettings")).toEqual([]);
      expect(drawn.box.querySelector("[data-model]")!.textContent).toBe("test-model");
      expect(field().closest(".hidden")).toBeNull();
    });

    it("clears what was said about the old setup once a new one is saved", async () => {
      await start();
      desktop.refusal = "The model turned the request down (401): Incorrect API key provided.";
      await run("click 1 1");
      await open();

      await type(labelled("Key"), "sk-test-0123456789");
      await save();

      expect(note().getAttribute("role")).toBeNull();
    });

    it("cannot be opened while a goal is worked on", async () => {
      await start();

      await run("open the settings");

      expect((drawn.box.querySelector("[data-model]") as HTMLButtonElement).disabled).toBe(true);
    });

    it("does not listen to the microphone key while it is open", async () => {
      await start();
      await open();

      await act(async () => void window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, code: "Space", key: " ", ctrlKey: true })));

      expect(desktop.sent("listen")).toEqual([]);
    });
  });

  describe("with the settings", () => {
    const page = () => drawn.box.querySelector('section[aria-label$="ettings"]')?.getAttribute("aria-label");

    it("opens them from the gear, which shuts them again", async () => {
      await start();

      await click(button("Settings"));
      expect(page()).toBe("Settings");
      expect(button("Model").textContent).toContain("test-model");

      await click(button("Settings"));
      expect(page()).toBeUndefined();
    });

    it("goes back from the model to where it was opened from", async () => {
      await start();
      await click(button("Settings"));
      await click(button("Model"));
      expect(page()).toBe("Model settings");

      await click(button("Back"));
      expect(page()).toBe("Settings");
      await click(button("Back"));
      expect(page()).toBeUndefined();

      await click(drawn.box.querySelector("[data-model]")!);
      await click(button("Back"));
      expect(page()).toBeUndefined();
    });

    it("opens the folder of the log, or says why it could not", async () => {
      await start();
      await click(button("Settings"));

      await click(button("Open"));
      expect(desktop.sent("openLogs")).toEqual(["openLogs"]);

      desktop.refusal = "The folder could not be opened.";
      await click(button("Open"));
      expect(drawn.box.querySelector('[role="alert"]')!.textContent).toBe("The folder could not be opened.");
    });

    it("cannot be opened while a goal is worked on", async () => {
      await start();
      await run("open the settings");

      expect(button("Settings").disabled).toBe(true);
    });
  });

  describe("shown from the shortcut or the tray", () => {
    const opened = (opening: "box" | "settings") => act(async () => desktop.open(opening));
    const settings = () => drawn.box.querySelector('section[aria-label="Settings"]');

    it("puts the cursor in the box, and keeps what was written there", async () => {
      await start();
      await type(field(), "half a goal");
      field().blur();

      await opened("box");

      expect(document.activeElement).toBe(field());
      expect(field().value).toBe("half a goal");
      expect(desktop.sent("send")).toEqual([]);
    });

    it("opens the settings, with the shortcut in them", async () => {
      await start();

      await opened("settings");

      expect(settings()!.textContent).toContain("Ctrl+Shift+Space");
    });

    it("starts and stops nothing while a goal is worked on, and leaves the settings shut", async () => {
      await start();
      await run("open the settings");
      await act(async () => desktop.tell({ kind: "asking", turn: 1, esc: true }));

      await opened("box");
      await opened("settings");

      expect(settings()).toBeNull();
      expect(desktop.sent("send")).toEqual(["send open the settings"]);
      expect(desktop.sent("stop")).toEqual([]);
    });
  });

  it("says nothing about versions when this is the newest", async () => {
    await start();

    expect(desktop.sent("update")).toEqual(["update"]);
    expect(drawn.box.textContent).not.toContain("is out");
  });

  it("says when a newer version is out, and opens the account page for it", async () => {
    desktop.newer = "0.2.0";
    await start();

    await click(button("Version 0.2.0 is out"));

    expect(desktop.sent("getUpdate")).toEqual(["getUpdate"]);
  });

  it("says why the account page could not be opened", async () => {
    desktop.newer = "0.2.0";
    await start();
    desktop.refusal = "The browser could not be opened: no browser";

    await click(button("Version 0.2.0 is out"));

    expect(note().textContent).toBe("The browser could not be opened: no browser");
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
