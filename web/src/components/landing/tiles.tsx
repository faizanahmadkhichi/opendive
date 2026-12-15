"use client";

import clsx from "clsx";
import { ArrowRight, Check, CircleSlash, MousePointerClick, Repeat } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Mode, ModeSwitch } from "@/components/landing/mode-switch";

/**
 * What keeps you in charge, as a wall of small live pieces: some to press, some that play their
 * part on a loop while they are in view. Each has a name under it and no more words than that.
 */

/** Counts 0, 1, 2… every `ms` while the element is on screen; stays at `still` for reduced motion. */
function useLoop(steps: number, ms: number, still = steps - 1) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = setTimeout(() => setStep(still));
      return () => clearTimeout(id);
    }
    let id: ReturnType<typeof setInterval> | undefined;
    const watch = new IntersectionObserver(([entry]) => {
      clearInterval(id);
      if (entry.isIntersecting) id = setInterval(() => setStep((step) => (step + 1) % steps), ms);
    });
    watch.observe(el);
    return () => {
      clearInterval(id);
      watch.disconnect();
    };
  }, [steps, ms, still]);
  return [ref, step] as const;
}

export function Tiles() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Tile name="Dry-run first">
        <DryRun />
      </Tile>
      <Tile name="Esc stops it, from any program">
        <Escape />
      </Tile>
      <Tile name="Any provider, any model">
        <Models />
      </Tile>
      <Tile name="Looks again after every step">
        <Looks />
      </Tile>
      <Tile name="Or write the command yourself">
        <Commands />
      </Tile>
      <Tile name="Ends on its own">
        <Turns />
      </Tile>
    </ul>
  );
}

function Tile({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <li className="flex h-64 flex-col rounded-[20px] bg-muted ring-1 ring-black/[0.03] dark:ring-white/[0.04]">
      <div className="grid flex-1 place-items-center px-5 pt-5">{children}</div>
      <h3 className="px-5 pt-3 pb-4 text-sm font-medium">{name}</h3>
    </li>
  );
}

const card = "w-full rounded-xl bg-surface p-3 text-xs shadow-raised";

/** The same click, only shown or really done. The visitor flips the switch. */
function DryRun() {
  const [mode, setMode] = useState<Mode>("dry-run");
  const performed = mode === "drive";
  return (
    <div className="w-full max-w-72 space-y-3.5">
      <p className={clsx(card, "flex items-center gap-2.5")}>
        <MousePointerClick size={14} className="shrink-0 text-ink-quiet" />
        <span className="font-medium">Click</span>
        <span className="font-mono text-[11px] text-muted-foreground">640, 360</span>
        <span key={mode} className={clsx("arrive ml-auto text-[11px] font-medium", performed ? "text-success" : "text-muted-foreground")}>
          {performed ? "Done" : "Shown"}
        </span>
      </p>
      <div className="flex justify-center">
        <ModeSwitch mode={mode} onChange={setMode} />
      </div>
    </div>
  );
}

/** A run that is going, and the key that ends it. It starts again by itself. */
function Escape() {
  const [stopped, setStopped] = useState(false);
  useEffect(() => {
    if (!stopped) return;
    const id = setTimeout(() => setStopped(false), 2600);
    return () => clearTimeout(id);
  }, [stopped]);
  return (
    <div className="w-full max-w-72 space-y-3.5">
      <p key={String(stopped)} className={clsx(card, "arrive flex items-center gap-2.5 text-muted-foreground")}>
        {stopped ? <CircleSlash size={14} className="shrink-0 text-ink-quiet" /> : <span aria-hidden="true" className="thinking size-[14px] shrink-0" />}
        {stopped ? "Stopped" : "Looking at the screen"}
      </p>
      <div className="flex justify-center">
        <button type="button" aria-label="Press Esc" onClick={() => setStopped(true)} className="keycap">
          Esc
        </button>
      </div>
    </div>
  );
}

const KEYS = [
  { name: "OPENROUTER_API_KEY", about: "one key, many models" },
  { name: "OPENAI_API_KEY", about: "a key of your own" },
  { name: "OPENDIVE_BASE_URL", about: "any server, even a local one" },
];

/** The three ways to give it a model, each a line of the .env file. */
function Models() {
  const [ref, step] = useLoop(KEYS.length, 1700, 0);
  return (
    <div ref={ref} className="w-full max-w-72 space-y-1.5">
      {KEYS.map(({ name }, n) => (
        <p
          key={name}
          className={clsx(
            "rounded-lg bg-surface px-3 py-2 font-mono text-[11px] shadow-raised transition-all duration-500",
            n === step ? "text-primary-text ring-2 ring-primary" : "text-muted-foreground",
          )}
        >
          {name}
        </p>
      ))}
      <p key={step} className="arrive pt-1 text-center text-[11px] text-muted-foreground">
        {KEYS[step].about}
      </p>
    </div>
  );
}

/** The parts of a run, and the order they light in: it looks before every act, and once more at the end. */
const PARTS = ["Ask", "Look", "Act", "Done"];
const ORDER = [0, 1, 2, 1, 2, 1, 3];

function Looks() {
  const [ref, step] = useLoop(ORDER.length, 800);
  const lit = ORDER[step];
  return (
    <div ref={ref} className="flex items-center gap-1.5 text-xs">
      {PARTS.map((part, n) => (
        <span key={part} className="flex items-center gap-1.5">
          {/* Between looking and acting it goes round. */}
          {n > 0 && (n === 2 ? <Repeat size={12} className="text-primary-text" /> : <ArrowRight size={12} className="text-ink-quiet" />)}
          <span
            className={clsx(
              "rounded-lg bg-surface px-2.5 py-2 font-medium shadow-raised transition-all duration-300",
              n === lit ? "text-primary-text ring-2 ring-primary" : "text-muted-foreground",
            )}
          >
            {part}
          </span>
        </span>
      ))}
    </div>
  );
}

const COMMANDS = [
  { line: "click 640 360", title: "Click" },
  { line: 'type "hello"', title: "Type “hello”" },
  { line: "scroll 640 360 0 3", title: "Scroll down 3" },
  { line: "key ctrl+l", title: "Press Ctrl+L" },
  { line: "double 640 360", title: "Double-click" },
  { line: "wait 500", title: "Wait 500 ms" },
];

/** A command as it is written, and what it does. */
function Commands() {
  const [ref, step] = useLoop(COMMANDS.length, 1600, 0);
  const { line, title } = COMMANDS[step];
  return (
    <div ref={ref} className="w-full max-w-72 space-y-2">
      <code key={line} className="arrive block truncate rounded-xl bg-[#101828] px-3 py-2.5 font-mono text-[12px] text-gray-100">
        {line}
      </code>
      <p key={title} className={clsx(card, "arrive flex items-center gap-2.5")}>
        <Check size={13} className="shrink-0 text-success" />
        <span className="font-medium">{title}</span>
      </p>
    </div>
  );
}

/** The most turns a goal gets, and the turn this one says it is done. */
const TURNS = 25;
const DONE_AT = 7;

function Turns() {
  const [ref, step] = useLoop(DONE_AT + 4, 420, DONE_AT);
  const turn = Math.min(step + 1, DONE_AT);
  const done = step >= DONE_AT;
  return (
    <div ref={ref} className="space-y-3">
      <div className="grid grid-cols-[repeat(25,minmax(0,1fr))] gap-[3px]">
        {Array.from({ length: TURNS }, (_, n) => (
          <span key={n} className={clsx("size-1.5 rounded-full transition-colors duration-300", n < turn ? (done ? "bg-success" : "bg-primary") : "bg-foreground/15")} />
        ))}
      </div>
      <p className="flex items-center justify-center gap-1.5 text-xs tabular-nums">
        {done ? (
          <span className="flex items-center gap-1.5 font-medium text-success">
            <Check size={13} /> done at turn {DONE_AT}
          </span>
        ) : (
          <span className="text-muted-foreground">
            turn {turn} of {TURNS}
          </span>
        )}
      </p>
    </div>
  );
}
