import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Companion } from "@/components/companion";
import type { Step } from "@/lib/desktop";
import { step } from "./fake-desktop";
import { draw, type Drawn } from "./render";

describe("Companion", () => {
  let drawn: Drawn;
  let send: (step: Step) => Promise<void>;
  let stopped: boolean;

  beforeEach(async () => {
    vi.useFakeTimers();
    stopped = false;
    let handler: (step: Step) => void = () => {};
    drawn = await draw(
      <Companion
        restAfterMs={4000}
        subscribe={(next) => {
          handler = next;
          return () => {
            stopped = true;
          };
        }}
      />,
    );
    send = (step) => act(async () => handler(step));
  });

  afterEach(() => {
    drawn.remove();
    vi.useRealTimers();
  });

  const companion = () => drawn.box.querySelector<HTMLElement>(".companion")!;
  const caption = () => drawn.box.querySelector(".companion-caption");

  it("is out of sight until there is a step", () => {
    expect(companion().dataset.awake).toBe("false");
    expect(caption()).toBeNull();
  });

  it("goes to where a step acts and says what the step is", async () => {
    // The middle of a 1280×720 frame.
    await send(step("click 639 359"));

    expect(companion().dataset.awake).toBe("true");
    expect(companion().style.transform).toBe("translate3d(49.9609375vw, 49.93055555555556vh, 0)");
    expect(caption()!.textContent).toBe("ClickDry-run: nothing was touched");
  });

  it("stays where it was for a step with no place", async () => {
    await send(step("click 639 359"));
    const before = companion().style.transform;

    await send(step('type "hello"', true));

    expect(companion().style.transform).toBe(before);
    expect(caption()!.textContent).toBe("Type “hello”");
  });

  it("rings for a click that was performed, and not for one only shown", async () => {
    await send(step("click 10 10"));
    expect(drawn.box.querySelector(".companion-ring")).toBeNull();

    await send(step("click 10 10", true));
    expect(drawn.box.querySelector(".companion-ring")).not.toBeNull();
  });

  it("does not ring for a move", async () => {
    await send(step("move 10 10", true));

    expect(drawn.box.querySelector(".companion-ring")).toBeNull();
  });

  it("keeps its caption on the screen near the right and bottom edges", async () => {
    await send(step("click 100 100"));
    expect(companion().dataset.side).toBe("right");
    expect(companion().dataset.rise).toBe("false");

    await send(step("click 1270 710"));
    expect(companion().dataset.side).toBe("left");
    expect(companion().dataset.rise).toBe("true");
  });

  it("fades a while after the last step, and each step starts the wait again", async () => {
    await send(step("click 10 10"));
    await act(async () => void vi.advanceTimersByTime(3000));
    await send(step("click 20 20"));
    await act(async () => void vi.advanceTimersByTime(3000));
    expect(companion().dataset.awake).toBe("true");

    await act(async () => void vi.advanceTimersByTime(1000));
    expect(companion().dataset.awake).toBe("false");
  });

  it("stops listening when it is taken away", () => {
    drawn.remove();
    drawn = { box: document.createElement("div"), remove: () => {} };

    expect(stopped).toBe(true);
  });
});
