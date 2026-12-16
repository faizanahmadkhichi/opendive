import clsx from "clsx";
import { AppWindow, Check, CircleHelp, CircleSlash, Coins, CornerDownRight, Grab, Keyboard, Mouse, MousePointer2, MousePointerClick, Timer } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Command, Step } from "@/lib/desktop";
import { stepPlace, stepTitle } from "@/lib/steps";

const ICONS: Record<Command["kind"], typeof Check> = {
  move: MousePointer2,
  click: MousePointerClick,
  drag: Grab,
  scroll: Mouse,
  type: Keyboard,
  key: Keyboard,
  open: AppWindow,
  wait: Timer,
  ask: CircleHelp,
  done: Check,
};

/**
 * One line of the list, with a number of its own so two of the same can be told apart: a step,
 * a question asked before a risky step, a note about the run, such as a line that was skipped or that the run was stopped, what the
 * person asked for, at the start or while it was worked on, or what a goal cost.
 */
export type Entry = { id: number } & EntryBody;
export type EntryBody = { kind: "step"; step: Step } | { kind: "asked"; text: string } | { kind: "note"; text: string; about?: string } | { kind: "said"; text: string } | { kind: "spent"; text: string };

/**
 * Everything that happened so far, oldest first. The newest stays in view. While the goal waits,
 * for the model or for the person to let go of the mouse, a last line says what for. Nothing is
 * drawn until there is something to show.
 */
export function StepList({ entries, status = "" }: { entries: Entry[]; status?: string }) {
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "nearest" });
  }, [entries.length, status]);

  if (entries.length === 0 && !status) return null;
  return (
    <ol aria-label="Steps" className="space-y-0.5">
      {entries.map((entry, index) => (
        <li key={entry.id} ref={!status && index === entries.length - 1 ? end : undefined} className="arrive flex items-center gap-2.5 px-2 py-1 text-[12.5px]">
          <EntryLine entry={entry} />
        </li>
      ))}
      {status && (
        <li ref={end} role="status" className="arrive flex items-center gap-2.5 px-2 py-1 text-[12.5px] text-muted-foreground">
          <span aria-hidden="true" className="thinking size-[14px] shrink-0" />
          <span>{status}</span>
        </li>
      )}
    </ol>
  );
}

function EntryLine({ entry }: { entry: Entry }) {
  switch (entry.kind) {
    case "step":
      return <StepLine step={entry.step} />;
    case "asked":
      return <AskedLine text={entry.text} />;
    case "said":
      return <SaidLine text={entry.text} />;
    case "note":
      return <NoteLine text={entry.text} about={entry.about} />;
    case "spent":
      return <SpentLine text={entry.text} />;
  }
}

function StepLine({ step }: { step: Step }) {
  const Icon = ICONS[step.command.kind];
  const place = stepPlace(step);
  const finished = step.command.kind === "done";
  // Words for the person, shown whole. They are neither done to the screen nor only shown.
  const spoken = finished || step.command.kind === "ask";
  return (
    <>
      <Icon size={14} className={clsx("shrink-0", finished ? "text-success" : spoken ? "text-warning" : "text-ink-quiet")} />
      <span className={clsx("min-w-0 flex-1 font-medium", spoken ? "select-text" : "truncate")}>{stepTitle(step.command)}</span>
      {place && <span className="font-mono text-[11px] text-muted-foreground">{place}</span>}
      {!spoken && (
        <span className={step.performed ? "w-11 text-right text-[11px] font-medium text-success" : "w-11 text-right text-[11px] text-muted-foreground"}>
          {step.performed ? "Done" : "Shown"}
        </span>
      )}
    </>
  );
}

/** What is about to happen, whole: it is what the person says yes to. */
function AskedLine({ text }: { text: string }) {
  return (
    <>
      <CircleHelp size={14} className="mt-0.5 shrink-0 self-start text-warning" />
      <span className="min-w-0 flex-1 font-medium break-words select-text">{text}</span>
    </>
  );
}

/** The person's own words, whole: they are what the steps under them are for. */
function SaidLine({ text }: { text: string }) {
  return (
    <>
      <CornerDownRight size={14} className="shrink-0 self-start mt-0.5 text-primary-text" />
      <span className="min-w-0 flex-1 font-medium select-text">{text}</span>
    </>
  );
}

function SpentLine({ text }: { text: string }) {
  return (
    <>
      <Coins size={14} className="shrink-0 text-ink-quiet" />
      <span className="min-w-0 flex-1 text-muted-foreground tabular-nums select-text">{text}</span>
    </>
  );
}

function NoteLine({ text, about }: { text: string; about?: string }) {
  return (
    <>
      <CircleSlash size={14} className={clsx("shrink-0 text-ink-quiet", about && "mt-0.5 self-start")} />
      <span className="min-w-0 flex-1 text-muted-foreground">
        <span className="block truncate">{text}</span>
        {about && <span className="block text-[11.5px] leading-snug break-words text-ink-quiet select-text">{about}</span>}
      </span>
    </>
  );
}
