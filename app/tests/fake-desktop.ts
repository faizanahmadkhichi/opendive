import type { Command, Desktop, Mode, Shot, Step } from "@/lib/desktop";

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
 * It answers a command the way the real one would, for the few commands the tests write.
 */
export class FakeDesktop implements Desktop {
  /** Every request, in order: "look", "act click 1 2", "setMode drive", "close". */
  requests: string[] = [];
  current: Mode = "dry-run";
  shot: Shot = SHOT;
  /** When set, look and act are refused with this sentence. */
  refusal = "";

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

  act(line: string): Promise<Step> {
    this.requests.push(`act ${line}`);
    return this.refusal ? Promise.reject(this.refusal) : Promise.resolve(step(line, this.current === "drive", this.shot));
  }

  minimize = (): void => {
    this.requests.push("minimize");
  };

  close = (): void => {
    this.requests.push("close");
  };
}

/** The step the real side would answer with, for `click X Y`, `move X Y` and `type "text"`. */
export function step(line: string, performed = false, shot: Shot = SHOT): Step {
  const command = read(line);
  if (!("at" in command)) return { line, command, at: null, spot: null, performed };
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

function read(line: string): Command {
  const pointed = /^(click|move) (\d+) (\d+)$/.exec(line);
  if (pointed) {
    const at = { x: Number(pointed[2]), y: Number(pointed[3]) };
    return pointed[1] === "click" ? { kind: "click", at, button: "left", count: 1 } : { kind: "move", at };
  }
  const typed = /^type "(.*)"$/.exec(line);
  if (typed) return { kind: "type", text: typed[1] };
  throw new Error(`The fake desktop does not know the command: ${line}`);
}
