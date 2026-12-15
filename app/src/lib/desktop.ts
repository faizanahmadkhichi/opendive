// What the windows ask of the Rust side, and the shapes it answers in.
// The Rust types are in crates/core; its session test checks a step is sent in this shape.

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

/** One monitor, in the units the pointer moves in. */
export type Display = { id: number; origin: Point; size: Size; primary: boolean };

/** A place on a display as fractions of its width and height. */
export type Spot = { x: number; y: number };

export type Button = "left" | "right" | "middle";

export type Command =
  | { kind: "move"; at: Point }
  | { kind: "click"; at: Point; button: Button; count: number }
  | { kind: "scroll"; at: Point; dx: number; dy: number }
  | { kind: "type"; text: string }
  | { kind: "wait"; ms: number }
  | { kind: "done"; summary: string };

/** One command, where it acts on the screen, and whether it was carried out. */
export type Step = { line: string; command: Command; at: Point | null; spot: Spot | null; performed: boolean };

/** Dry-run shows where a command would act. Drive uses the real mouse and keyboard. */
export type Mode = "dry-run" | "drive";

/** A picture of the screen: `preview` is an image URL, and commands point at pixels of `frame`. */
export type Shot = { frame: Size; display: Display; preview: string; tookMs: number };

/** The panel's side of the app. The real one is in tauri.ts; tests use tests/fake-desktop.ts. */
export interface Desktop {
  mode(): Promise<Mode>;
  setMode(mode: Mode): Promise<void>;
  look(): Promise<Shot>;
  /** Rejects with a sentence to show the person. */
  act(line: string): Promise<Step>;
  minimize(): void;
  close(): void;
}

/** Calls `handler` with each step as it is planned and again once it is performed. Returns how to stop. */
export type Subscribe = (handler: (step: Step) => void) => () => void;

/** The sentence in whatever a failed request was rejected with. */
export function messageOf(error: unknown): string {
  if (typeof error === "string" && error) return error;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong.";
}
