import { ArrowUp } from "lucide-react";
import { forwardRef } from "react";
import { MODE_ABOUT, ModeSwitch } from "@/components/mode-switch";
import type { Mode } from "@/lib/desktop";

/** The one place to ask for something: a line for the command, the mode beside the button that runs it. */
export const CommandBox = forwardRef<
  HTMLInputElement,
  {
    value: string;
    mode: Mode;
    busy: boolean;
    error: string;
    onChange: (value: string) => void;
    onMode: (mode: Mode) => void;
    onRun: () => void;
  }
>(function CommandBox({ value, mode, busy, error, onChange, onMode, onRun }, ref) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && value.trim()) onRun();
      }}
    >
      <div className="rounded-2xl bg-surface p-2 shadow-float transition-shadow focus-within:shadow-[var(--elev-float),0_0_0_3px_color-mix(in_oklch,var(--ring)_26%,transparent)]">
        <input
          ref={ref}
          aria-label="Command"
          aria-invalid={error ? true : undefined}
          aria-describedby="command-note"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="click 640 360"
          autoComplete="off"
          spellCheck={false}
          className="block h-9 w-full bg-transparent px-2 font-mono text-[13px] outline-none select-text placeholder:text-ink-quiet"
        />
        <div className="mt-1 flex items-center justify-between">
          <ModeSwitch mode={mode} onChange={onMode} />
          <button type="submit" aria-label="Run" disabled={busy || !value.trim()} className="btn btn-ink size-8 rounded-[10px] p-0">
            <ArrowUp size={15} strokeWidth={2.4} />
          </button>
        </div>
      </div>
      {/* One quiet line under the box: what went wrong, or else what the mode does. */}
      <p
        id="command-note"
        role={error ? "alert" : undefined}
        className={`mt-2.5 px-2 text-[12px] leading-snug select-text ${error ? "text-danger" : mode === "drive" ? "text-warning" : "text-muted-foreground"}`}
      >
        {error || MODE_ABOUT[mode]}
      </p>
    </form>
  );
});
