// The real Desktop: each call is a command in app/src-tauri/src/commands.rs.

import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { CodexState, Desktop, Ending, Mode, OllamaState, Opening, Progress, Settings, Shortcut, Shot, Spent, Step, Subscribe } from "@/lib/desktop";

export const tauriDesktop: Desktop = {
  mode: () => invoke<Mode>("mode"),
  setMode: (mode) => invoke("set_mode", { mode }),
  model: () => invoke<string>("model"),
  settings: () => invoke<Settings | null>("settings"),
  saveSettings: (change) => invoke("save_settings", change),
  codexState: () => invoke<CodexState>("codex_state"),
  ollamaState: () => invoke<OllamaState>("ollama_state"),
  forgetSettings: () => invoke("forget_settings"),
  shortcut: () => invoke<Shortcut>("shortcut"),
  setShortcut: (keys) => invoke<Shortcut>("set_shortcut", { keys }),
  spent: () => invoke<Spent>("spent"),
  update: () => invoke<string | null>("update"),
  getUpdate: () => invoke("get_update"),
  look: () => invoke<Shot>("look"),
  send: (line) => invoke<Ending | null>("send", { line }),
  steer: (line) => invoke<boolean>("steer", { line }),
  approve: (id) => invoke("approve", { id }),
  stop: () => invoke("stop"),
  // The languages of the computer: what is said is most likely in one of them.
  listen: () => invoke<boolean>("listen", { languages: navigator.languages }),
  getVoice: () => invoke<boolean>("get_voice"),
  cancelVoice: () => invoke("cancel_voice"),
  openLogs: () => invoke("open_logs"),
  stopListening: () => invoke("stop_listening"),
  onProgress: (handler) => {
    const listening = listen<Progress>("progress", (event) => handler(event.payload));
    return () => void listening.then((stop) => stop());
  },
  onOpen: (handler) => {
    const listening = listen<Opening>("open", (event) => handler(event.payload));
    return () => void listening.then((stop) => stop());
  },
  minimize: () => void getCurrentWindow().minimize(),
  close: () => void getCurrentWindow().close(),
};

/** Steps, as the Rust side sends them to the overlay. */
export const onStep: Subscribe = (handler) => {
  const listening = listen<Step>("step", (event) => handler(event.payload));
  return () => void listening.then((stop) => stop());
};
