import clsx from "clsx";
import type { Mode } from "@/lib/desktop";

const MODES: { mode: Mode; label: string }[] = [
  { mode: "dry-run", label: "Dry-run" },
  { mode: "drive", label: "Drive" },
];

/** What each mode does, in one line. */
export const MODE_ABOUT: Record<Mode, string> = {
  "dry-run": "Dry-run shows where it would act. Nothing is clicked or typed.",
  drive: "Drive uses your real mouse and keyboard.",
};

/** Dry-run or Drive: two choices side by side, with the picked one raised. */
export function ModeSwitch({ mode, disabled = false, onChange }: { mode: Mode; disabled?: boolean; onChange: (mode: Mode) => void }) {
  return (
    <div
      role="radiogroup"
      aria-label="Mode"
      aria-disabled={disabled || undefined}
      className={clsx(
        "relative grid w-[148px] shrink-0 grid-cols-2 rounded-[9px] bg-muted p-[3px] shadow-[inset_0_0_0_0.5px_var(--border)] transition-opacity",
        disabled && "opacity-60",
      )}
    >
      {/* The raised plate under the picked choice. It slides. */}
      <span
        aria-hidden="true"
        className={clsx(
          "absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-[6px] bg-surface shadow-raised transition-transform duration-300 ease-land",
          mode === "drive" && "translate-x-full",
        )}
      />
      {MODES.map((each) => (
        <button
          key={each.mode}
          type="button"
          role="radio"
          aria-checked={each.mode === mode}
          disabled={disabled}
          onClick={() => onChange(each.mode)}
          className={clsx(
            "relative h-[26px] rounded-[6px] text-[12px] font-medium transition-colors",
            each.mode === mode ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {each.label}
        </button>
      ))}
    </div>
  );
}
