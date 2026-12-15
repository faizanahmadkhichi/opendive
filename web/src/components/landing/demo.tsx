"use client";

import clsx from "clsx";
import { ArrowUp, Check, CircleSlash, type LucideIcon, Minus, MousePointerClick, Palette, Settings, Square, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MODE_ABOUT, type Mode, ModeSwitch } from "@/components/landing/mode-switch";
import { Logo } from "@/components/logo";

/**
 * The app at work, in the page: a pretend screen with a Settings window on it, and the opendive
 * window beside it. Pick something to ask for and the pointer goes and does it, one look and one
 * click at a time, the way the app does. Dry-run only shows the first place it would click.
 */

type Pane = "general" | "appearance" | "sound";
type Accent = "blue" | "green";
type Desk = { pane: Pane; dark: boolean; muted: boolean; accent: Accent };

/** One click: the control it presses, and what pressing it does to the desk. */
type Act = { spot: string; apply: (desk: Desk) => Desk };

/** Something to ask for. What it says and what it takes depend on how the desk is now. */
type Goal = { id: string; ask: (desk: Desk) => string; plan: (desk: Desk) => Act[]; summary: (desk: Desk) => string };

type EntryBody = { kind: "click"; at: string; performed: boolean } | { kind: "done"; text: string } | { kind: "note"; text: string };
type Entry = { id: number } & EntryBody;

/** Where the pointer is, as a distance from where it rests, and what its caption says. */
type Pointer = { x: number; y: number; side: "left" | "right"; performed: boolean; step: number };

const START: Desk = { pane: "general", dark: false, muted: false, accent: "blue" };

const open = (pane: Pane): Act => ({ spot: `nav-${pane}`, apply: (desk) => ({ ...desk, pane }) });
const flipDark: Act = { spot: "dark", apply: (desk) => ({ ...desk, dark: !desk.dark }) };
const flipMute: Act = { spot: "mute", apply: (desk) => ({ ...desk, muted: !desk.muted }) };
const paint = (accent: Accent): Act => ({ spot: `accent-${accent}`, apply: (desk) => ({ ...desk, accent }) });

/** The clicks to get to a pane's control: the pane first, unless it is open already. */
const through = (pane: Pane, desk: Desk, act: Act): Act[] => (desk.pane === pane ? [act] : [open(pane), act]);

const GOALS: Goal[] = [
  {
    id: "dark",
    ask: (desk) => (desk.dark ? "Turn off Dark mode" : "Turn on Dark mode"),
    plan: (desk) => through("appearance", desk, flipDark),
    summary: (desk) => (desk.dark ? "Dark mode is on" : "Dark mode is off"),
  },
  {
    id: "mute",
    ask: (desk) => (desk.muted ? "Turn the sound back on" : "Mute the sound"),
    plan: (desk) => through("sound", desk, flipMute),
    summary: (desk) => (desk.muted ? "The sound is muted" : "The sound is back on"),
  },
  {
    id: "accent",
    ask: (desk) => (desk.accent === "blue" ? "Make the accent green" : "Make the accent blue"),
    plan: (desk) => through("appearance", desk, paint(desk.accent === "blue" ? "green" : "blue")),
    summary: (desk) => `The accent is ${desk.accent}`,
  },
];

const PANES: { pane: Pane; label: string; icon: LucideIcon }[] = [
  { pane: "general", label: "General", icon: Settings },
  { pane: "appearance", label: "Appearance", icon: Palette },
  { pane: "sound", label: "Sound", icon: Volume2 },
];

/** How long it looks at the screen, how long the pointer flies, and the breath after a click. */
const LOOK_MS = 900;
const FLY_MS = 700;
const REST_MS = 450;
/** How long the pointer stays after the last step. */
const SLEEP_MS = 4000;

/** Where the pointer rests, as a part of the desk. */
const REST = { x: 0.42, y: 0.62 };
/** Past this part of the desk's width, the caption moves to the pointer's other side. */
const FLIP_ACROSS = 0.6;
/** The picture of the screen the app sends is at most this wide: places are pixels of it. */
const PICTURE_WIDTH = 1280;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The middle of a control on the desk. */
function locate(desk: HTMLElement, spot: string) {
  const control = desk.querySelector<HTMLElement>(`[data-spot="${spot}"]`);
  if (!control) return null;
  const frame = desk.getBoundingClientRect();
  const box = control.getBoundingClientRect();
  const x = box.left + box.width / 2 - frame.left;
  const y = box.top + box.height / 2 - frame.top;
  const scale = PICTURE_WIDTH / frame.width;
  return {
    x: x - frame.width * REST.x,
    y: y - frame.height * REST.y,
    side: x > frame.width * FLIP_ACROSS ? ("left" as const) : ("right" as const),
    place: `${Math.round(x * scale)}, ${Math.round(y * scale)}`,
  };
}

export function Demo() {
  const [desk, setDesk] = useState(START);
  const [mode, setMode] = useState<Mode>("drive");
  const [line, setLine] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [asking, setAsking] = useState(false);
  const [working, setWorking] = useState(false);
  const [pointer, setPointer] = useState<Pointer | null>(null);
  const [awake, setAwake] = useState(false);
  const [rings, setRings] = useState(0);

  const stage = useRef<HTMLDivElement>(null);
  // The desk as a run sees it: a run goes on across many renders.
  const latest = useRef(START);
  // Each run has a number. A run that finds a newer number has been stopped or replaced.
  const run = useRef(0);
  const nextId = useRef(1);
  // Whether anything was ever asked for. Until then, it plays once by itself.
  const asked = useRef(false);
  const sleep = useRef<ReturnType<typeof setTimeout>>(undefined);

  const change = useCallback((to: (desk: Desk) => Desk) => {
    latest.current = to(latest.current);
    setDesk(latest.current);
  }, []);

  const add = useCallback((entry: EntryBody) => {
    const id = nextId.current++;
    setEntries((entries) => [...entries, { id, ...entry }]);
  }, []);

  /** The run is over: the box empties, and the pointer leaves a little later. */
  const end = useCallback(() => {
    setAsking(false);
    setWorking(false);
    setLine("");
    clearTimeout(sleep.current);
    sleep.current = setTimeout(() => setAwake(false), SLEEP_MS);
  }, []);

  const start = useCallback(
    async (goal: Goal, mode: Mode) => {
      const frame = stage.current;
      if (!frame) return;
      asked.current = true;
      const id = ++run.current;
      const stopped = () => run.current !== id;
      const drive = mode === "drive";
      clearTimeout(sleep.current);
      setLine(goal.ask(latest.current));
      setEntries([]);
      setWorking(true);

      for (const act of goal.plan(latest.current)) {
        setAsking(true);
        await pause(LOOK_MS);
        if (stopped()) return;
        setAsking(false);
        const spot = locate(frame, act.spot);
        if (!spot) break;
        setPointer((before) => ({ x: spot.x, y: spot.y, side: spot.side, performed: drive, step: (before?.step ?? 0) + 1 }));
        setAwake(true);
        await pause(FLY_MS);
        if (stopped()) return;
        if (drive) {
          change(act.apply);
          setRings((count) => count + 1);
        }
        add({ kind: "click", at: spot.place, performed: drive });
        // Dry-run shows the first click and ends: the screen did not change, so there is nothing new to look at.
        if (!drive) return end();
        await pause(REST_MS);
        if (stopped()) return;
      }

      setAsking(true);
      await pause(LOOK_MS);
      if (stopped()) return;
      add({ kind: "done", text: goal.summary(latest.current) });
      end();
    },
    [add, change, end],
  );

  const stop = useCallback(() => {
    run.current++;
    add({ kind: "note", text: "Stopped" });
    end();
  }, [add, end]);

  // It plays once by itself, when it comes into view.
  useEffect(() => {
    const frame = stage.current;
    if (!frame || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watch.disconnect();
        if (!asked.current) void start(GOALS[0], "drive");
      },
      { threshold: 0.6 },
    );
    watch.observe(frame);
    return () => watch.disconnect();
  }, [start]);

  // Esc stops it, as in the app.
  useEffect(() => {
    if (!working) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [working, stop]);

  // Leaving the page ends a run.
  useEffect(
    () => () => {
      run.current++;
      clearTimeout(sleep.current);
    },
    [],
  );

  /** The visitor presses a control of the desk themself. Not while a run is going: it would be undone. */
  const press = (act: Act) => {
    if (!working) change(act.apply);
  };

  return (
    <div role="group" aria-label="A demo of opendive" className="relative text-left">
      <div
        ref={stage}
        data-dark={desk.dark}
        data-accent={desk.accent}
        className={clsx("desk relative h-[300px] overflow-hidden rounded-[16px] sm:h-[400px] lg:h-[520px]", asking && "looking")}
      >
        <div className="desk-window absolute inset-3 flex flex-col overflow-hidden rounded-xl bg-[var(--d-window)] shadow-float sm:inset-6 lg:top-12 lg:right-[364px] lg:bottom-12 lg:left-12">
          <div className="flex h-9 shrink-0 items-center gap-2 border-b border-[var(--d-line)] px-3 text-[12px] font-medium">
            <Settings size={13} className="text-[var(--d-quiet)]" />
            Settings
            <span aria-hidden="true" className="ml-auto flex gap-1.5">
              {[0, 1, 2].map((dot) => (
                <span key={dot} className="size-2 rounded-full bg-[var(--d-track)]" />
              ))}
            </span>
          </div>
          <div className="flex min-h-0 flex-1">
            <nav aria-label="Settings" className="shrink-0 space-y-0.5 border-r border-[var(--d-line)] bg-[var(--d-side)] p-2 sm:w-44">
              {PANES.map(({ pane, label, icon: Icon }) => (
                <button
                  key={pane}
                  type="button"
                  data-spot={`nav-${pane}`}
                  aria-current={desk.pane === pane ? "page" : undefined}
                  onClick={() => press(open(pane))}
                  className={clsx(
                    "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12.5px] font-medium",
                    desk.pane === pane ? "bg-[color-mix(in_oklch,var(--d-accent)_14%,transparent)] text-[var(--d-accent)]" : "text-[var(--d-quiet)]",
                  )}
                >
                  <Icon size={14} className="shrink-0" />
                  {/* On a phone there is room for the picture only. */}
                  <span className="max-sm:sr-only">{label}</span>
                </button>
              ))}
            </nav>
            <div key={desk.pane} className="arrive min-w-0 flex-1 px-4 py-3 sm:px-6 sm:py-5">
              {desk.pane === "general" && (
                <>
                  <Row label="Name">
                    <span className="whitespace-nowrap text-[var(--d-quiet)]">My computer</span>
                  </Row>
                  <Row label="Updates">
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-[var(--d-quiet)]">
                      <Check size={13} /> Up to date
                    </span>
                  </Row>
                </>
              )}
              {desk.pane === "appearance" && (
                <>
                  <Row label="Dark mode">
                    <Toggle spot="dark" label="Dark mode" on={desk.dark} onPress={() => press(flipDark)} />
                  </Row>
                  <Row label="Accent">
                    <span className="flex gap-2">
                      {(["blue", "green"] as const).map((accent) => (
                        <button
                          key={accent}
                          type="button"
                          data-spot={`accent-${accent}`}
                          aria-label={accent}
                          aria-pressed={desk.accent === accent}
                          onClick={() => press(paint(accent))}
                          className={clsx(
                            "size-[22px] rounded-full",
                            accent === "blue" ? "bg-[#2f5be6]" : "bg-[#208a58]",
                            desk.accent === accent && "shadow-[0_0_0_2px_var(--d-window),0_0_0_4px_var(--d-accent)]",
                          )}
                        />
                      ))}
                    </span>
                  </Row>
                </>
              )}
              {desk.pane === "sound" && (
                <>
                  <Row label="Mute">
                    <Toggle spot="mute" label="Mute" on={desk.muted} onPress={() => press(flipMute)} />
                  </Row>
                  <Row label="Volume">
                    <span className="flex items-center gap-2 text-[var(--d-quiet)]">
                      {desk.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                      <span className="h-1 w-20 overflow-hidden rounded-full bg-[var(--d-track)] sm:w-28">
                        <span className={clsx("block h-full rounded-full bg-[var(--d-accent)] transition-[width] duration-500 ease-land", desk.muted ? "w-0" : "w-[70%]")} />
                      </span>
                    </span>
                  </Row>
                </>
              )}
            </div>
          </div>
        </div>

        {/* The pointer opendive draws over the screen. */}
        <div className="companion" data-awake={awake} data-side={pointer?.side ?? "right"} style={{ left: `${REST.x * 100}%`, top: `${REST.y * 100}%`, transform: `translate3d(${pointer?.x ?? 0}px, ${pointer?.y ?? 0}px, 0)` }}>
          <svg className="companion-pointer" width="22" height="22" viewBox="0 0 26 26" aria-hidden="true">
            <path d="M2.2 1.6 21.6 10a1 1 0 0 1-.1 1.88l-7.3 2.3-2.3 7.3a1 1 0 0 1-1.88.1L1.6 2.2a.46.46 0 0 1 .6-.6Z" fill="#18181b" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
          {rings > 0 && <span key={`ring-${rings}`} className="companion-ring" />}
          {pointer && (
            <p key={`caption-${pointer.step}`} className="companion-caption">
              Click
              {!pointer.performed && <small>Dry-run: nothing was touched</small>}
            </p>
          )}
        </div>
      </div>

      {/* The opendive window: what was done, and one box to ask for the next thing. */}
      <div className="mt-2 flex flex-col overflow-hidden rounded-[14px] bg-ground shadow-float lg:absolute lg:right-5 lg:bottom-5 lg:mt-0 lg:w-[324px]">
        <div className="flex h-11 shrink-0 items-center gap-2 pr-3.5 pl-4">
          <Logo size={18} />
          <span className="text-[13.5px] font-semibold tracking-tight">opendive</span>
          <span aria-hidden="true" className="ml-auto flex items-center gap-3 text-ink-quiet">
            <Minus size={14} />
            <X size={14} />
          </span>
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-3 pb-3">
          <ol aria-label="Steps" className="h-[104px] space-y-0.5 overflow-hidden py-1">
            {entries.map((entry) => (
              <li key={entry.id} className="arrive flex items-center gap-2.5 px-2 py-1 text-[12.5px]">
                <Line entry={entry} />
              </li>
            ))}
            {asking && (
              <li className="arrive flex items-center gap-2.5 px-2 py-1 text-[12.5px] text-muted-foreground">
                <span aria-hidden="true" className="thinking size-[14px] shrink-0" />
                Looking at the screen
              </li>
            )}
          </ol>

          <p className="px-2 pb-1.5 text-[11px] text-ink-quiet">Ask for one of these</p>
          <div className="flex flex-wrap gap-1.5 pb-3">
            {GOALS.map((goal) => (
              <button
                key={goal.id}
                type="button"
                disabled={working}
                onClick={() => void start(goal, mode)}
                className="rounded-full bg-surface px-2.5 py-1 text-[12px] font-medium shadow-raised transition-[opacity,background-color] hover:bg-muted disabled:opacity-50"
              >
                {goal.ask(desk)}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-surface p-2 shadow-float">
            <p className={clsx("flex h-9 items-center truncate px-2 text-[13px]", !line && "text-ink-quiet")}>{line || "Ask for something, or write a command"}</p>
            <div className="mt-1 flex items-center gap-2">
              {/* The mode cannot change under a goal that is being worked on. */}
              <ModeSwitch mode={mode} disabled={working} onChange={setMode} />
              <span className="min-w-0 flex-1 truncate text-right font-mono text-[11px] text-ink-quiet">your model</span>
              {working ? (
                <button type="button" aria-label="Stop" onClick={stop} className="btn btn-plain size-8 shrink-0 rounded-[10px] p-0">
                  <Square size={12} strokeWidth={0} fill="currentColor" />
                </button>
              ) : (
                <span aria-hidden="true" className="btn btn-ink size-8 shrink-0 rounded-[10px] p-0 opacity-50">
                  <ArrowUp size={15} strokeWidth={2.4} />
                </span>
              )}
            </div>
          </div>
          <p className={clsx("mt-2.5 px-2 text-[12px] leading-snug", mode === "drive" ? "text-warning" : "text-muted-foreground")}>{working ? "Press Esc to stop." : MODE_ABOUT[mode]}</p>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 border-b border-[var(--d-line)] text-[13px]">
      <span className="font-medium">{label}</span>
      {children}
    </div>
  );
}

function Toggle({ spot, label, on, onPress }: { spot: string; label: string; on: boolean; onPress: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} data-spot={spot} onClick={onPress} className={clsx("relative h-[22px] w-[38px] shrink-0 rounded-full", on ? "bg-[var(--d-accent)]" : "bg-[var(--d-track)]")}>
      <span className={clsx("absolute top-[2px] left-[2px] size-[18px] rounded-full bg-white shadow-sm transition-transform duration-300 ease-land", on && "translate-x-4")} />
    </button>
  );
}

/** One line of the list, as the app writes it. */
function Line({ entry }: { entry: Entry }) {
  switch (entry.kind) {
    case "click":
      return (
        <>
          <MousePointerClick size={14} className="shrink-0 text-ink-quiet" />
          <span className="min-w-0 flex-1 truncate font-medium">Click</span>
          <span className="font-mono text-[11px] text-muted-foreground">{entry.at}</span>
          <span className={entry.performed ? "w-11 text-right text-[11px] font-medium text-success" : "w-11 text-right text-[11px] text-muted-foreground"}>{entry.performed ? "Done" : "Shown"}</span>
        </>
      );
    case "done":
      return (
        <>
          <Check size={14} className="shrink-0 text-success" />
          <span className="min-w-0 flex-1 font-medium">{entry.text}</span>
        </>
      );
    case "note":
      return (
        <>
          <CircleSlash size={14} className="shrink-0 text-ink-quiet" />
          <span className="min-w-0 flex-1 truncate text-muted-foreground">{entry.text}</span>
        </>
      );
  }
}
