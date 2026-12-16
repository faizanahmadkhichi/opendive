"use client";

import clsx from "clsx";
import { AppWindow, ArrowRight, Check, CircleHelp, CornerDownRight, Grab, Keyboard, KeyRound, type LucideIcon, Mic, Monitor, Mouse, MousePointerClick } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Mode, ModeSwitch } from "@/components/landing/mode-switch";
import { Logo } from "@/components/logo";

/** What it does: things to ask for with the steps they take, and the ways to ask. */
export function Abilities() {
  return (
    <div className="mt-10 grid gap-3 sm:grid-cols-2">
      <Work />
      <Tile name="Just talk" about="Press once. It sends what you say when you pause.">
        <Talk />
      </Tile>
      <Tile name="Call it from any app" about="A shortcut shows and hides it. So does its tray icon.">
        <Summon />
      </Tile>
    </div>
  );
}

/** How a person stays in charge of it: each tile is a piece of the app's own window, with a short name. */
export function Control() {
  return (
    <div className="mt-10 grid gap-3 sm:grid-cols-2">
      <Tile name="It asks first" about="The model is told to ask before it sends, buys or deletes.">
        <Ask />
      </Tile>
      <Tile name="Change your mind" about="Say more while it works. No starting again.">
        <p className="flex items-center gap-2.5 text-muted-foreground">
          <Check size={14} className="shrink-0 text-success" /> Click
        </p>
        <Said>Use the search box instead</Said>
        <Busy>Looking at the screen</Busy>
      </Tile>
      <TakeBack />
      <Tile name="Try it safely" about="Dry-run shows where it would act. Drive does it.">
        <Modes />
      </Tile>
    </div>
  );
}

function Tile({ name, about, children }: { name: string; about: string; children: React.ReactNode }) {
  return (
    <section className="lit flex flex-col rounded-[20px] bg-surface p-3 ring-1 ring-black/[0.07] dark:ring-white/[0.08]">
      <div className="flex h-36 flex-col justify-center gap-2.5 rounded-[14px] bg-ground px-5 text-[13px] sm:px-8">{children}</div>
      <h3 className="px-3 pt-4 text-[15px] font-medium">{name}</h3>
      <p className="px-3 pt-1 pb-2 text-sm text-muted-foreground">{about}</p>
    </section>
  );
}

function Said({ children }: { children: React.ReactNode }) {
  return (
    <p className="arrive flex items-center gap-2.5 font-medium">
      <CornerDownRight size={14} className="shrink-0 text-primary-text" />
      {children}
    </p>
  );
}

function Busy({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 text-muted-foreground">
      <span aria-hidden="true" className="thinking size-[14px] shrink-0" />
      {children}
    </p>
  );
}

/** Moving the mouse over this tile makes it wait, as the app does, until the mouse has been still for a second. */
function TakeBack() {
  const [moving, setMoving] = useState(false);
  const still = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(still.current), []);
  const moved = () => {
    setMoving(true);
    clearTimeout(still.current);
    still.current = setTimeout(() => setMoving(false), 1000);
  };
  return (
    <div onPointerMove={moved} onPointerDown={moved} className="grid">
      <Tile name="Take the mouse back" about="Move it and opendive waits until you let go.">
        <Busy>{moving ? "Waiting while you use the mouse" : "Looking at the screen"}</Busy>
      </Tile>
    </div>
  );
}

/** The microphone button, on and off. It opens no microphone. */
function Talk() {
  const [on, setOn] = useState(true);
  return (
    <div className="flex items-center gap-4">
      <button type="button" aria-label="Talk, in this picture" aria-pressed={on} onClick={() => setOn(!on)} className={clsx("btn btn-plain size-11 shrink-0 rounded-[13px] p-0", on && "hearing")}>
        <Mic size={20} />
      </button>
      {on ? <Said>Turn on Dark mode</Said> : <p className="text-muted-foreground">The microphone is closed</p>}
    </div>
  );
}

/** The shortcut, as a button. Pressing it shows and hides a small opendive window. */
function Summon() {
  const [shown, setShown] = useState(true);
  return (
    <div className="flex items-center justify-between gap-4">
      <button type="button" aria-label="Ctrl+Shift+Space, in this picture" aria-pressed={shown} onClick={() => setShown(!shown)} className="flex flex-wrap gap-1.5 rounded-lg">
        {["Ctrl", "Shift", "Space"].map((key) => (
          <kbd key={key} className="rounded-[7px] bg-surface px-2 py-1.5 font-mono text-[11px] shadow-raised">
            {key}
          </kbd>
        ))}
      </button>
      {shown && (
        <p className="arrive flex shrink-0 items-center gap-2 rounded-[10px] bg-surface px-3 py-2.5 font-semibold tracking-tight shadow-float">
          <Logo size={16} /> opendive
        </p>
      )}
    </div>
  );
}

/** The switch between the two modes, and the same step in each. */
function Modes() {
  const [mode, setMode] = useState<Mode>("dry-run");
  return (
    <>
      <ModeSwitch mode={mode} onChange={setMode} />
      <p className="flex items-center gap-2.5 font-medium">
        <MousePointerClick size={14} className="shrink-0 text-ink-quiet" />
        <span className="flex-1">Click</span>
        <span className={clsx("text-[11px]", mode === "drive" ? "text-success" : "font-normal text-muted-foreground")}>{mode === "drive" ? "Done" : "Shown"}</span>
      </p>
    </>
  );
}

/** Things to ask for that take more than clicks, with the steps as the app writes them. */
const JOBS: { ask: string; steps: { icon: LucideIcon; text: string }[]; done: string }[] = [
  {
    ask: "Write Sam a note in Word",
    steps: [
      { icon: AppWindow, text: "Open Word" },
      { icon: Keyboard, text: "Type “Hi Sam, see you at 3”" },
      { icon: Keyboard, text: "Press Ctrl+S" },
    ],
    done: "The note is saved",
  },
  {
    ask: "Find the refund rules on example.com",
    steps: [
      { icon: AppWindow, text: "Open example.com" },
      { icon: MousePointerClick, text: "Click" },
      { icon: Mouse, text: "Scroll down 5" },
    ],
    done: "Refunds are given for 30 days",
  },
  {
    ask: "Move the report to my Work folder",
    steps: [
      { icon: AppWindow, text: "Open my downloads" },
      { icon: Mouse, text: "Scroll down 3" },
      { icon: Grab, text: "Drag" },
    ],
    done: "The report is in Work",
  },
];

/** Pick something to ask for, and its steps come into the app's window one after another. Nothing is opened or typed. */
function Work() {
  const [job, setJob] = useState(JOBS[0]);
  return (
    <section className="lit grid items-center gap-x-8 gap-y-5 rounded-[20px] bg-surface p-3 ring-1 ring-black/[0.07] sm:col-span-2 lg:grid-cols-2 dark:ring-white/[0.08]">
      <div className="px-3 pt-4 lg:px-5 lg:py-4">
        <h3 className="text-xl tracking-[-0.025em]">More than clicks</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">It opens apps, folders and websites, types, scrolls and drags.</p>
        <div role="group" aria-label="Ask for one of these" className="mt-5 divide-y border-y">
          {JOBS.map((each) => (
            <button
              key={each.ask}
              type="button"
              aria-pressed={each === job}
              onClick={() => setJob(each)}
              className={clsx("flex w-full items-center justify-between gap-3 py-3.5 text-left text-[14px] transition-colors", each === job ? "font-medium" : "text-muted-foreground hover:text-foreground")}
            >
              {each.ask}
              <ArrowRight size={14} className={clsx("shrink-0 transition-opacity", each === job ? "text-primary-text" : "opacity-40")} />
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-[14px] bg-ground p-4 sm:p-8">
        <div className="mx-auto max-w-sm rounded-[14px] bg-surface p-4 shadow-float">
          <p className="flex items-center gap-2 text-[13px] font-semibold tracking-tight">
            <Logo size={18} /> opendive
          </p>
          <ol key={job.ask} aria-label="Steps" className="mt-4 space-y-3 text-[13px]">
            <Line icon={CornerDownRight} tone="text-primary-text">
              {job.ask}
            </Line>
            {job.steps.map(({ icon, text }, index) => (
              <Line key={text} icon={icon} tone="text-ink-quiet" place={index + 1} done>
                {text}
              </Line>
            ))}
            <Line icon={Check} tone="text-success" place={job.steps.length + 1}>
              {job.done}
            </Line>
          </ol>
        </div>
      </div>
    </section>
  );
}

/** One line of the app's list. `place` is how many lines come in before it. */
function Line({ icon: Icon, tone, place = 0, done = false, children }: { icon: LucideIcon; tone: string; place?: number; done?: boolean; children: React.ReactNode }) {
  return (
    <li className="arrive flex items-center gap-2.5 font-medium" style={{ animationDelay: `${place * 450}ms` }}>
      <Icon size={14} className={clsx("shrink-0", tone)} />
      <span className="min-w-0 flex-1">{children}</span>
      {done && <span className="text-[11px] text-success">Done</span>}
    </li>
  );
}

/** What a connection needs, or where something goes with it. `here`: it stays on the person's own computer. */
type Fact = { text: string; here?: boolean };

/** The connections of the app, as its settings name them. The privacy page says the same in full. */
const CONNECTIONS: { name: string; key: Fact; screen: Fact; voice: Fact }[] = [
  { name: "ChatGPT", key: { text: "None. Your plan, through Codex" }, screen: { text: "Goes to OpenAI" }, voice: { text: "Written down on your computer", here: true } },
  { name: "OpenRouter", key: { text: "Yours" }, screen: { text: "Goes to OpenRouter" }, voice: { text: "Goes to OpenRouter" } },
  { name: "OpenAI", key: { text: "Yours" }, screen: { text: "Goes to OpenAI" }, voice: { text: "Goes to OpenAI" } },
  { name: "Ollama", key: { text: "None" }, screen: { text: "Stays on your computer", here: true }, voice: { text: "Written down on your computer", here: true } },
  { name: "Your server", key: { text: "Only if it wants one" }, screen: { text: "Goes to your server" }, voice: { text: "Goes there, or stays on your computer" } },
];

/** Pick a connection: whether it needs a key, and where the screen and the voice go. */
export function Connections() {
  const [picked, setPicked] = useState(CONNECTIONS[0]);
  const facts: { what: string; icon: LucideIcon; fact: Fact }[] = [
    { what: "Key", icon: KeyRound, fact: picked.key },
    { what: "Your screen", icon: Monitor, fact: picked.screen },
    { what: "Your voice", icon: Mic, fact: picked.voice },
  ];
  return (
    <div className="mt-10">
      <div role="group" aria-label="Connection" className="flex flex-wrap justify-center gap-1.5">
        {CONNECTIONS.map((each) => (
          <button
            key={each.name}
            type="button"
            aria-pressed={each === picked}
            onClick={() => setPicked(each)}
            className={clsx("h-9 rounded-full px-4 text-[13px] font-medium transition-colors", each === picked ? "bg-ink text-ink-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
          >
            {each.name}
          </button>
        ))}
      </div>
      <dl aria-live="polite" className="mt-6 grid gap-3 sm:grid-cols-3">
        {facts.map(({ what, icon: Icon, fact }) => (
          <div key={what} className="lit rounded-[20px] bg-surface p-5 ring-1 ring-black/[0.07] sm:p-6 dark:ring-white/[0.08]">
            <dt className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Icon size={14} /> {what}
            </dt>
            <dd className={clsx("mt-2 text-[15px] font-medium sm:mt-6", fact.here && "text-success")}>{fact.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Ask() {
  const [answer, setAnswer] = useState("");
  return (
    <>
      <p className="flex items-center gap-2.5 font-medium">
        <CircleHelp size={14} className="shrink-0 text-warning" />
        Send this email to Sam?
      </p>
      {answer ? (
        <Said>{answer}</Said>
      ) : (
        <div className="flex gap-2 pl-6">
          {["No", "Yes"].map((words) => (
            <button key={words} type="button" onClick={() => setAnswer(words)} className={clsx("btn h-8 px-3 text-[13px]", words === "Yes" ? "btn-ink" : "btn-plain")}>
              {words}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
