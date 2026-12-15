// The real Desktop: each call is a command in app/src-tauri/src/commands.rs.

import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Desktop, Mode, Shot, Step, Subscribe } from "@/lib/desktop";

export const tauriDesktop: Desktop = {
  mode: () => invoke<Mode>("mode"),
  setMode: (mode) => invoke("set_mode", { mode }),
  look: () => invoke<Shot>("look"),
  act: (line) => invoke<Step>("act", { line }),
  minimize: () => void getCurrentWindow().minimize(),
  close: () => void getCurrentWindow().close(),
};

/** Steps, as the Rust side sends them to the overlay. */
export const onStep: Subscribe = (handler) => {
  const listening = listen<Step>("step", (event) => handler(event.payload));
  return () => void listening.then((stop) => stop());
};
