import { Check, Keyboard, Mouse, MousePointer2, MousePointerClick, Timer } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Command, Step } from "@/lib/desktop";
import { stepPlace, stepTitle } from "@/lib/steps";

const ICONS: Record<Command["kind"], typeof Check> = {
  move: MousePointer2,
  click: MousePointerClick,
  scroll: Mouse,
  type: Keyboard,
  wait: Timer,
  done: Check,
};

/** A step with a number of its own, so the list can tell two of the same command apart. */
export type Entry = { id: number; step: Step };

/** Every step run so far, oldest first. The newest stays in view. Nothing is drawn until there is one. */
export function StepList({ entries }: { entries: Entry[] }) {
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "nearest" });
  }, [entries.length]);

  if (entries.length === 0) return null;
  return (
    <ol aria-label="Steps" className="space-y-0.5">
      {entries.map(({ id, step }, index) => {
        const Icon = ICONS[step.command.kind];
        const place = stepPlace(step);
        return (
          <li key={id} ref={index === entries.length - 1 ? end : undefined} className="arrive flex items-center gap-2.5 px-2 py-1 text-[12.5px]">
            <Icon size={14} className="shrink-0 text-ink-quiet" />
            <span className="min-w-0 flex-1 truncate font-medium">{stepTitle(step.command)}</span>
            {place && <span className="font-mono text-[11px] text-muted-foreground">{place}</span>}
            <span className={step.performed ? "w-11 text-right text-[11px] font-medium text-success" : "w-11 text-right text-[11px] text-muted-foreground"}>
              {step.performed ? "Done" : "Shown"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
