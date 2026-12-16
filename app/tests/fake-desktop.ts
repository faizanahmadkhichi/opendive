import type { CodexState, Command, Desktop, Ending, Mode, OllamaState, Opening, Progress, ProviderName, Settings, Shortcut, Shot, Spent, Step } from "@/lib/desktop";

/** A 1×1 picture, so tests never hold a real screenshot. */
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

/** A 1280×720 picture of a 1920×1080 screen. */
export const SHOT: Shot = {
  frame: { width: 1280, height: 720 },
  display: { id: 1, origin: { x: 0, y: 0 }, size: { width: 1920, height: 1080 }, primary: true },
  preview: PIXEL,
  tookMs: 38,
};

/**
 * A stand-in for the Rust side: what it holds, and every request made to it.
 * It answers a command the way the real one would, for the few commands the tests write. Anything
 * else it is sent is a goal, which stays open until the test ends it with `finish` or `fail`.
 */
export class FakeDesktop implements Desktop {
  /** Every request, in order: "look", "send click 1 2", "steer use the menu", "setMode drive", "stop", "listen", "stopListening", "close". */
  requests: string[] = [];
  current: Mode = "dry-run";
  shot: Shot = SHOT;
  /** The model goals are sent to. Empty when none is set up. */
  modelName = "test-model";
  /** When set, look and send are refused with this sentence. */
  refusal = "";
  /** The setup saved in the app, and the key that goes with it. */
  saved: Settings | null = null;
  savedKey = "";
  /** What Codex says of itself. Nothing while it has not answered. */
  codex: CodexState | null = { state: "missing" };
  /** What Ollama says of itself. */
  ollama: OllamaState = { state: "missing" };
  /** The version that came after this one. Empty when this is the newest. */
  newer = "";
  /** Everything spent so far. */
  total: Spent = { dollars: 0, tokens: 0 };
  /** The shortcut that shows the panel. */
  summon: Shortcut = { keys: "Ctrl+Shift+Space", taken: false, usual: true };
  /** When set, the shortcut cannot be changed, with this sentence. */
  noShortcut = "";
  /** When set, settings cannot be saved or forgotten, with this sentence. */
  noSaving = "";
  /** When set, the microphone cannot be opened, with this sentence. */
  noMicrophone = "";
  /** Whether the voice file must be downloaded before the microphone can be opened. */
  noVoice = false;
  private voice: { resolve: (done: boolean) => void; reject: (reason: string) => void } | null = null;
  private openers = new Set<(opening: Opening) => void>();
  private handlers = new Set<(progress: Progress) => void>();
  private goal: { resolve: (ending: Ending) => void; reject: (reason: string) => void } | null = null;

  sent(prefix: string): string[] {
    return this.requests.filter((request) => request.startsWith(prefix));
  }

  mode(): Promise<Mode> {
    this.requests.push("mode");
    return Promise.resolve(this.current);
  }

  setMode(mode: Mode): Promise<void> {
    this.requests.push(`setMode ${mode}`);
    this.current = mode;
    return Promise.resolve();
  }

  look(): Promise<Shot> {
    this.requests.push("look");
    return this.refusal ? Promise.reject(this.refusal) : Promise.resolve(this.shot);
  }

  model(): Promise<string> {
    this.requests.push("model");
    return this.modelName ? Promise.resolve(this.modelName) : Promise.reject("No model is set up. Add OPENROUTER_API_KEY or OPENAI_API_KEY to the .env file.");
  }

  settings(): Promise<Settings | null> {
    this.requests.push("settings");
    return Promise.resolve(this.saved);
  }

  /** Saves as the real side does: an empty key keeps the one saved for that provider, and a server needs none. The model in use becomes the one named, or the provider's usual one. */
  saveSettings({ provider, key, model, address }: { provider: ProviderName; key: string; model: string; address: string }): Promise<void> {
    this.requests.push(`saveSettings ${provider}`);
    if (this.noSaving) return Promise.reject(this.noSaving);
    if (provider === "chatgpt" || provider === "ollama") {
      this.savedKey = "";
      this.saved = { provider, model, keyEnd: "", address: "" };
      this.modelName = model || "ChatGPT";
      return Promise.resolve();
    }
    const kept = this.saved?.provider === provider ? this.savedKey : "";
    this.savedKey = key.trim() || kept;
    if (!this.savedKey && provider !== "server") return Promise.reject("Paste your key first.");
    this.saved = { provider, model: model.trim(), keyEnd: this.savedKey.slice(-4), address: address.trim() };
    this.modelName = model.trim() || `usual-${provider}-model`;
    return Promise.resolve();
  }

  codexState(): Promise<CodexState> {
    this.requests.push("codexState");
    return this.codex ? Promise.resolve(this.codex) : new Promise(() => {});
  }

  ollamaState(): Promise<OllamaState> {
    this.requests.push("ollamaState");
    return Promise.resolve(this.ollama);
  }

  forgetSettings(): Promise<void> {
    this.requests.push("forgetSettings");
    if (this.noSaving) return Promise.reject(this.noSaving);
    this.saved = null;
    this.savedKey = "";
    this.modelName = "";
    return Promise.resolve();
  }

  update(): Promise<string | null> {
    this.requests.push("update");
    return Promise.resolve(this.newer || null);
  }

  getUpdate(): Promise<void> {
    this.requests.push("getUpdate");
    return this.refusal ? Promise.reject(this.refusal) : Promise.resolve();
  }

  shortcut(): Promise<Shortcut> {
    return Promise.resolve(this.summon);
  }

  setShortcut(keys: string | null): Promise<Shortcut> {
    this.requests.push(`setShortcut ${keys}`);
    if (this.noShortcut) return Promise.reject(this.noShortcut);
    this.summon = { keys: keys ?? "Ctrl+Shift+Space", taken: false, usual: keys === null };
    return Promise.resolve(this.summon);
  }

  spent(): Promise<Spent> {
    this.requests.push("spent");
    return Promise.resolve(this.total);
  }

  send(line: string): Promise<Ending | null> {
    this.requests.push(`send ${line}`);
    if (this.refusal) return Promise.reject(this.refusal);
    if (isCommand(line)) {
      this.tell({ kind: "step", step: step(line, this.current === "drive", this.shot) });
      return Promise.resolve(null);
    }
    return new Promise((resolve, reject) => {
      this.goal = { resolve, reject };
    });
  }

  /** Heard only while a goal is open, as on the real side. */
  steer(line: string): Promise<boolean> {
    this.requests.push(`steer ${line}`);
    return Promise.resolve(this.goal !== null);
  }

  approve(id: number): Promise<void> {
    this.requests.push(`approve ${id}`);
    return Promise.resolve();
  }

  stop(): Promise<void> {
    this.requests.push("stop");
    this.tell({ kind: "stopping" });
    return Promise.resolve();
  }

  listen(): Promise<boolean> {
    this.requests.push("listen");
    return this.noMicrophone ? Promise.reject(this.noMicrophone) : Promise.resolve(!this.noVoice);
  }

  /** Stays open until the test ends it with `voiceCame` or `voiceFailed`, also once it is cancelled: the real one takes a moment too. */
  getVoice(): Promise<boolean> {
    this.requests.push("getVoice");
    return new Promise((resolve, reject) => {
      this.voice = { resolve, reject };
    });
  }

  cancelVoice(): Promise<void> {
    this.requests.push("cancelVoice");
    return Promise.resolve();
  }

  openLogs(): Promise<void> {
    this.requests.push("openLogs");
    return this.refusal ? Promise.reject(this.refusal) : Promise.resolve();
  }

  /** The voice file is here. Wrap it in `act`. */
  voiceCame(): void {
    this.noVoice = false;
    this.voice?.resolve(true);
  }

  /** The voice file did not come, with this sentence. Wrap it in `act`. */
  voiceFailed(reason: string): void {
    this.voice?.reject(reason);
  }

  stopListening(): Promise<void> {
    this.requests.push("stopListening");
    return Promise.resolve();
  }

  /** Something is said into the open microphone, and comes back as these words. Wrap it in `act`. */
  say(words: string): void {
    this.tell({ kind: "writing" });
    this.tell({ kind: "heard", words });
  }

  onProgress(handler: (progress: Progress) => void): () => void {
    this.handlers.add(handler);
    return () => void this.handlers.delete(handler);
  }

  /** Something happens while a goal is worked on. Wrap it in `act`. */
  tell(progress: Progress): void {
    for (const handler of this.handlers) handler(progress);
  }

  onOpen(handler: (opening: Opening) => void): () => void {
    this.openers.add(handler);
    return () => void this.openers.delete(handler);
  }

  /** The shortcut or the tray shows the panel. Wrap it in `act`. */
  open(opening: Opening): void {
    for (const handler of this.openers) handler(opening);
  }

  /** The goal being worked on ends this way. */
  finish(ending: Ending): void {
    this.goal?.resolve(ending);
    this.goal = null;
  }

  /** The goal being worked on fails with this sentence. */
  fail(reason: string): void {
    this.goal?.reject(reason);
    this.goal = null;
  }

  /** How many are listening for progress. */
  get listeners(): number {
    return this.handlers.size;
  }

  minimize = (): void => {
    this.requests.push("minimize");
  };

  close = (): void => {
    this.requests.push("close");
  };
}

/** The step the real side would answer with, for `click X Y`, `move X Y`, `type "text"`, `ask "question"` and `done "summary"`. */
export function step(line: string, performed = false, shot: Shot = SHOT): Step {
  const command = read(line);
  if (!("at" in command) || !("x" in command.at)) return { line, command, at: null, spot: null, performed };
  const across = (command.at.x + 0.5) / shot.frame.width;
  const down = (command.at.y + 0.5) / shot.frame.height;
  return {
    line,
    command,
    at: { x: Math.floor(across * shot.display.size.width), y: Math.floor(down * shot.display.size.height) },
    spot: { x: across, y: down },
    performed,
  };
}

const POINTED = /^(click|move) (\d+) (\d+)$/;
const TYPED = /^type "(.*)"$/;
const ASKED = /^ask "(.*)"$/;
const DONE = /^done "(.*)"$/;

function isCommand(line: string): boolean {
  return POINTED.test(line) || TYPED.test(line) || DONE.test(line);
}

function read(line: string): Command {
  const pointed = POINTED.exec(line);
  if (pointed) {
    const at = { x: Number(pointed[2]), y: Number(pointed[3]) };
    return pointed[1] === "click" ? { kind: "click", at, button: "left", count: 1 } : { kind: "move", at };
  }
  const typed = TYPED.exec(line);
  if (typed) return { kind: "type", text: typed[1] };
  const asked = ASKED.exec(line);
  if (asked) return { kind: "ask", question: asked[1] };
  const done = DONE.exec(line);
  if (done) return { kind: "done", summary: done[1] };
  throw new Error(`The fake desktop does not know the command: ${line}`);
}
