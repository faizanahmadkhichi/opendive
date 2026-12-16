import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ShortcutSetting } from "@/components/shortcut-setting";
import { keysOf } from "@/lib/shortcut";
import { FakeDesktop } from "./fake-desktop";
import { click, draw, type Drawn } from "./render";

const event = (init: KeyboardEventInit, kind = "keydown") => new KeyboardEvent(kind, { bubbles: true, cancelable: true, ...init });

describe("keysOf", () => {
  it("names the keys held, then the key", () => {
    expect(keysOf(event({ code: "Space", key: " ", ctrlKey: true, shiftKey: true }), false)).toBe("ctrl+shift+Space");
    expect(keysOf(event({ code: "KeyO", key: "o", altKey: true, metaKey: true }), true)).toBe("alt+super+KeyO");
  });

  it("goes by the letter on Windows and by the place of the key on macOS", () => {
    const pressed = event({ code: "KeyQ", key: "a", altKey: true });

    expect(keysOf(pressed, false)).toBe("alt+KeyA");
    expect(keysOf(pressed, true)).toBe("alt+KeyQ");
  });

  it("goes by the place of a key that writes no plain letter", () => {
    expect(keysOf(event({ code: "KeyO", key: "ó", ctrlKey: true, altKey: true }), false)).toBe("ctrl+alt+KeyO");
  });
});

describe("ShortcutSetting", () => {
  let desktop: FakeDesktop;
  let drawn: Drawn;

  const start = async () => {
    drawn = await draw(<ShortcutSetting desktop={desktop} />);
  };
  const keys = () => drawn.box.querySelector<HTMLButtonElement>(".btn")!;
  const usual = () => drawn.box.querySelector('[aria-label="Use the default shortcut"]');
  const alert = () => drawn.box.querySelector('[role="alert"]')?.textContent;
  const press = (init: KeyboardEventInit, kind?: string) => act(async () => void window.dispatchEvent(event(init, kind)));

  beforeEach(() => {
    desktop = new FakeDesktop();
  });

  afterEach(() => drawn.remove());

  it("shows the shortcut, with no way back to the default when it is the default", async () => {
    await start();

    expect(keys().textContent).toBe("Ctrl+Shift+Space");
    expect(usual()).toBeNull();
    expect(alert()).toBeUndefined();
  });

  it("says when another program holds it", async () => {
    desktop.summon = { keys: "Ctrl+Shift+Space", taken: true, usual: true };

    await start();

    expect(alert()).toBe("Another program holds these keys. Choose others.");
  });

  it("takes the keys pressed, and goes back to the default when asked", async () => {
    await start();

    await click(keys());
    expect(keys().textContent).toBe("Press keys");
    await press({ code: "AltLeft", key: "Alt", altKey: true });
    expect(desktop.sent("setShortcut")).toEqual([]);
    await press({ code: "KeyO", key: "o", altKey: true });

    expect(desktop.sent("setShortcut")).toEqual(["setShortcut alt+KeyO"]);
    expect(keys().textContent).toBe("alt+KeyO");

    await click(usual()!);
    expect(desktop.sent("setShortcut")).toEqual(["setShortcut alt+KeyO", "setShortcut null"]);
    expect(keys().textContent).toBe("Ctrl+Shift+Space");
  });

  it("keeps the old keys, and says why, when the new ones are refused", async () => {
    desktop.noShortcut = "Ctrl+Alt+P is taken by another program.";
    await start();

    await click(keys());
    await press({ code: "KeyP", key: "p", ctrlKey: true, altKey: true });

    expect(alert()).toBe("Ctrl+Alt+P is taken by another program.");
    expect(keys().textContent).toBe("Ctrl+Shift+Space");
  });

  it("changes nothing on Esc, or when another window is in front", async () => {
    await start();

    await click(keys());
    await press({ code: "Escape", key: "Escape" });
    expect(keys().textContent).toBe("Ctrl+Shift+Space");

    await click(keys());
    await act(async () => void window.dispatchEvent(new Event("blur")));
    await press({ code: "KeyO", key: "o", altKey: true });

    expect(keys().textContent).toBe("Ctrl+Shift+Space");
    expect(desktop.sent("setShortcut")).toEqual([]);
  });

  it("is not pressed by a shortcut tried out while it has the focus", async () => {
    await start();
    const space = event({ code: "Space", key: " ", ctrlKey: true, shiftKey: true });

    await act(async () => void keys().dispatchEvent(space));

    expect(space.defaultPrevented).toBe(true);
  });

  it("says another program may hold keys that never arrive, and goes on waiting", async () => {
    await start();

    await click(keys());
    await press({ code: "ControlLeft", key: "Control", ctrlKey: true });
    await press({ code: "ControlLeft", key: "Control" }, "keyup");

    expect(alert()).toBe("Nothing yet. Another program may hold those keys.");
    expect(keys().textContent).toBe("Press keys");
  });
});
