import { ArrowUp, Square } from "lucide-react";
import { forwardRef } from "react";
import { MODE_ABOUT, ModeSwitch } from "@/components/mode-switch";
import type { Mode } from "@/lib/desktop";

/**
 * The one place to ask for something: a line for a goal or a command, with the mode and the model
 * beside the button that sends it. While a goal is worked on, that button stops it.
 */
export const CommandBox = forwardRef<
  HTMLInputElement,
  {
    value: string;
    mode: Mode;
    /** The model goals are sent to, or nothing when none is set up. */
    model: string;
    busy: boolean;
    /** A goal is being worked on and can be stopped. */
    stoppable: boolean;
    /** It was asked to stop and has not ended yet. */
    stopping: boolean;
    /** The Esc key will stop it, from any program. */
    escStops: boolean;
    error: string;
    onChange: (value: string) => void;
    onMode: (mode: Mode) => void;
    onRun: () => void;
    onStop: () => void;
  }
>(function CommandBox({ value, mode, model, busy, stoppable, stopping, escStops, error, onChange, onMode, onRun, onStop }, ref) {
  // One quiet line under the box: what went wrong, or how to stop what is going on, or else what the mode does.
  const working = stopping ? "Stopping. Nothing more will be clicked or typed." : escStops ? "Press Esc to stop." : "Press Stop to end it.";
  const note = error || (stoppable ? working : MODE_ABOUT[mode]);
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
          aria-label="Ask or command"
          aria-invalid={error ? true : undefined}
          aria-describedby="command-note"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Ask for something, or write a command"
          autoComplete="off"
          spellCheck={false}
          className="block h-9 w-full bg-transparent px-2 text-[13px] outline-none select-text placeholder:text-ink-quiet"
        />
        <div className="mt-1 flex items-center gap-2">
          {/* The mode cannot change under a goal that is being worked on. */}
          <ModeSwitch mode={mode} disabled={busy} onChange={onMode} />
          <span data-model className="min-w-0 flex-1 truncate text-right font-mono text-[11px] text-ink-quiet" title={model ? "The model goals are sent to" : undefined}>
            {model}
          </span>
          {stoppable ? (
            <button type="button" aria-label="Stop" disabled={stopping} onClick={onStop} className="btn btn-plain size-8 shrink-0 rounded-[10px] p-0">
              <Square size={12} strokeWidth={0} fill="currentColor" />
            </button>
          ) : (
            <button type="submit" aria-label="Run" disabled={busy || !value.trim()} className="btn btn-ink size-8 shrink-0 rounded-[10px] p-0">
              <ArrowUp size={15} strokeWidth={2.4} />
            </button>
          )}
        </div>
      </div>
      <p
        id="command-note"
        role={error ? "alert" : undefined}
        className={`mt-2.5 px-2 text-[12px] leading-snug select-text ${error ? "text-danger" : mode === "drive" ? "text-warning" : "text-muted-foreground"}`}
      >
        {note}
      </p>
    </form>
  );
});
