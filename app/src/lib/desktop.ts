// What the windows ask of the Rust side, and the shapes it answers in.
// The Rust types are in crates/core; its session test checks a step is sent in this shape.

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

/** One monitor, in the units the pointer moves in. */
export type Display = { id: number; origin: Point; size: Size; primary: boolean };

/** A place on a display as fractions of its width and height. */
export type Spot = { x: number; y: number };

export type Button = "left" | "right" | "middle";

/** Where a command acts: a pixel of the picture, or a control by its number in the list the model was given. */
export type Place = Point | { control: number };

export type Command =
  | { kind: "move"; at: Place }
  | { kind: "click"; at: Place; button: Button; count: number }
  /** The left button held at `from`, moved to `to` and let go. */
  | { kind: "drag"; from: Place; to: Place }
  | { kind: "scroll"; at: Place; dx: number; dy: number }
  | { kind: "type"; text: string }
  /** Keys pressed together, by name: `["ctrl", "l"]`. Every key before the last is held. */
  | { kind: "key"; keys: string[] }
  /** An installed app, a folder or an address to open, by the name it was asked for with. */
  | { kind: "open"; name: string }
  | { kind: "wait"; ms: number }
  /** A question for the person. In Drive the goal waits until something is said back. */
  | { kind: "ask"; question: string }
  | { kind: "done"; summary: string };

/** One command, where it acts on the screen, and whether it was carried out. */
export type Step = { line: string; command: Command; at: Point | null; spot: Spot | null; performed: boolean };

/** Dry-run shows where a command would act. Drive uses the real mouse and keyboard. */
export type Mode = "dry-run" | "drive";

/** A picture of the screen: `preview` is an image URL, and commands point at pixels of `frame`. */
export type Shot = { frame: Size; display: Display; preview: string; tookMs: number };

/** How a goal ended: the model said so, dry-run showed its first turn, someone stopped it, or its turns ran out. */
export type Ending = { reason: "done"; summary: string } | { reason: "shown" } | { reason: "stopped" } | { reason: "out-of-turns" };

/**
 * The providers the app can be set up for from its own settings. "chatgpt" is a ChatGPT subscription and "ollama"
 * the models on this computer, which have no key. "server" is any other server that speaks the same chat API.
 */
export type ProviderName = "openrouter" | "openai" | "gemini" | "chatgpt" | "ollama" | "server";

/** A model to choose: what it is called in a request, and what a person calls it. */
export type Offered = { value: string; label: string };

/**
 * Whether goals can be sent through Codex, which is how a ChatGPT subscription is used: it is not on
 * this computer, nobody is signed in, it is signed in with something paid for by use, or it is ready,
 * with the models the plan offers and the usual one first.
 */
export type CodexState =
  | { state: "missing" }
  | { state: "signed-out" }
  | { state: "other-account" }
  | { state: "ready"; models: Offered[] }
  | { state: "failed"; message: string };

/** Whether goals can be sent to Ollama: it is not running, it has no model that reads pictures, or it is ready, with those it has. */
export type OllamaState = { state: "missing" } | { state: "no-models" } | { state: "ready"; models: Offered[] } | { state: "failed"; message: string };

/**
 * The setup saved in the app. The key itself never comes back: only how it ends, or "" for a short one or none.
 * `model` is "" for the usual one, and `address` is "" for all but "server".
 */
export type Settings = { provider: ProviderName; model: string; keyEnd: string; address: string };

/** Money the provider says it charged, in US dollars, and the tokens of answers that came without a price. */
export type Spent = { dollars: number; tokens: number };

/**
 * The shortcut that shows the panel from any program, such as "Ctrl+Shift+Space". `taken`: another
 * program holds it, so it does nothing. `usual`: it is the one the app comes with.
 */
export type Shortcut = { keys: string; taken: boolean; usual: boolean };

/** What the panel is shown with, from the shortcut or the tray: the cursor in the box, or its settings. */
export type Opening = "box" | "settings";

/** The microphone: closed, open and waiting for something to be said, or open while what was said is written down. */
export type Voice = "off" | "listening" | "writing";

/** What happens while something that was sent is worked on. */
export type Progress =
  /** The screen is being looked at and the model asked. Turns count from 1. `esc`: the Esc key will stop the run. */
  | { kind: "asking"; turn: number; esc: boolean }
  /** A command, carried out or in dry-run only shown. */
  | { kind: "step"; step: Step }
  /** A line the model wrote that could not be carried out. */
  | { kind: "problem"; line: string; message: string }
  /** The person has taken the mouse. Nothing is done until they have let go of it. */
  | { kind: "waiting" }
  /** The next step is risky. It is left until `approve` is called with this id, or something else is said, which is a no. */
  | { kind: "approval"; id: number; question: string }
  /** An answer was paid for: what it cost, and everything spent so far. */
  | { kind: "spent"; spent: Spent; total: Spent }
  /** Someone asked the run to stop, with the button or the Esc key. It ends before its next command. */
  | { kind: "stopping" }
  /** The open microphone heard something said, which is being written down. */
  | { kind: "writing" }
  /** What was said, written down. "" when no words were in it. */
  | { kind: "heard"; words: string }
  /** What was said could not be written down, with why. */
  | { kind: "unheard"; message: string }
  /** How much of the voice file has come, from 0 to 100. */
  | { kind: "fetching"; percent: number };

/** The panel's side of the app. The real one is in tauri.ts; tests use tests/fake-desktop.ts. */
export interface Desktop {
  mode(): Promise<Mode>;
  setMode(mode: Mode): Promise<void>;
  /** The name of the model that goals are sent to. Rejects with why none is set up. */
  model(): Promise<string>;
  /** The setup saved in the app, or null when none was. */
  settings(): Promise<Settings | null>;
  /** Saves a setup. An empty key keeps the one saved for that provider and address. Rejects with why it was not saved. */
  saveSettings(change: { provider: ProviderName; key: string; model: string; address: string }): Promise<void>;
  /** Asks the Codex on this computer who is signed in. It takes a moment, and sends nothing to a model. */
  codexState(): Promise<CodexState>;
  /** Asks the Ollama on this computer which of its models read pictures. Nothing is sent to a model. */
  ollamaState(): Promise<OllamaState>;
  /** Deletes the saved setup, key and all. */
  forgetSettings(): Promise<void>;
  /** The shortcut that shows the panel. */
  shortcut(): Promise<Shortcut>;
  /** Changes it at once, to keys such as "ctrl+shift+Space" or, with null, the usual ones. Rejects with why they cannot be used, and then the old ones still work. */
  setShortcut(keys: string | null): Promise<Shortcut>;
  /** Everything spent through the app on this computer. */
  spent(): Promise<Spent>;
  /** The version that came after this one, such as "0.2.0", or null when this is the newest or nobody could be asked. */
  update(): Promise<string | null>;
  /** Opens the account page in the browser, where the newest installer is. Rejects with why it could not. */
  getUpdate(): Promise<void>;
  look(): Promise<Shot>;
  /**
   * Sends what was written: a command, or a goal in plain words for the model. Steps arrive through
   * onProgress. Resolves with how a goal ended, or null for a single command. Rejects with a sentence
   * to show the person.
   */
  send(line: string): Promise<Ending | null>;
  /**
   * Says more to the goal being worked on: the model is shown it on its next turn. Resolves false
   * when no goal is worked on, as when it ended in that moment: the words went nowhere.
   */
  steer(line: string): Promise<boolean>;
  /** Says yes to the one risky step that was asked about with this id. */
  approve(id: number): Promise<void>;
  /** Ends the goal being worked on, before its next command. */
  stop(): Promise<void>;
  /**
   * Opens the microphone, which listens until `stopListening`. Each thing said arrives through
   * onProgress once the person pauses. Rejects with why it could not be opened. Resolves false, and
   * stays closed, when the voice file must be downloaded first: what is said is
   * written down on this computer when the connection has nothing that does it.
   */
  listen(): Promise<boolean>;
  /** Downloads the voice file, with how far it is through onProgress. Resolves false when it was cancelled. */
  getVoice(): Promise<boolean>;
  /** Ends the download of the voice file. */
  cancelVoice(): Promise<void>;
  /** Opens the folder the log is in. Rejects with why it could not. */
  openLogs(): Promise<void>;
  /** Closes the microphone. */
  stopListening(): Promise<void>;
  /** Calls `handler` as things happen. Returns how to stop listening. */
  onProgress(handler: (progress: Progress) => void): () => void;
  /** Calls `handler` each time the shortcut or the tray shows the panel. Returns how to stop listening. */
  onOpen(handler: (opening: Opening) => void): () => void;
  minimize(): void;
  close(): void;
}

/** Calls `handler` with each step as it is planned and again once it is performed. Returns how to stop. */
export type Subscribe = (handler: (step: Step) => void) => () => void;

/** The sentence in whatever a failed request was rejected with. */
export function messageOf(error: unknown): string {
  if (typeof error === "string" && error) return error;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. The log in Settings may have details.";
}
