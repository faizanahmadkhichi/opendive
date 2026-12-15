import clsx from "clsx";
import { ArrowUp, Mic, Square } from "lucide-react";
import { forwardRef } from "react";
import { MODE_ABOUT, ModeSwitch } from "@/components/mode-switch";
import type { Mode, Voice } from "@/lib/desktop";

/** What the microphone is doing, in one line. */
const VOICE_ABOUT: Record<Exclude<Voice, "off">, string> = {
  listening: "Listening. Let go when you are done.",
  writing: "Writing down what you said.",
};

/**
 * The one place to ask for something: a line for a goal or a command, with the mode and the model
 * beside the button that sends it. While a goal is worked on, that button stops it. The microphone
 * beside it is held to say the line instead of writing it.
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
    voice: Voice;
    error: string;
    onChange: (value: string) => void;
    onMode: (mode: Mode) => void;
    onRun: () => void;
    onStop: () => void;
    /** The microphone button or its key went down. */
    onTalk: () => void;
    /** It came up again. */
    onLetGo: () => void;
    /** The model's name was pressed, to change it or its key. */
    onModel: () => void;
  }
>(function CommandBox({ value, mode, model, busy, stoppable, stopping, escStops, voice, error, onChange, onMode, onRun, onStop, onTalk, onLetGo, onModel }, ref) {
  // One quiet line under the box: what went wrong, or how to stop what is going on, or what the
  // microphone is doing, or else what the mode does.
  const working = stopping ? "Stopping. Nothing more will be clicked or typed." : escStops ? "Press Esc to stop." : "Press Stop to end it.";
  const note = error || (stoppable ? working : voice === "off" ? MODE_ABOUT[mode] : VOICE_ABOUT[voice]);
  const held = (key: string) => key === " " || key === "Enter";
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
          <span className="flex min-w-0 flex-1 justify-end">
            {/* The model goals are sent to. Pressing it opens its settings. With none set up, it says how to add one. */}
            <button
              type="button"
              data-model
              disabled={busy}
              onClick={onModel}
              title={model ? "Change the model or its key" : undefined}
              className={clsx(
                "max-w-full truncate rounded-md px-1.5 py-1 transition-colors hover:bg-muted disabled:pointer-events-none",
                model ? "font-mono text-[11px] text-ink-quiet hover:text-foreground" : "text-[12px] font-medium text-primary-text",
              )}
            >
              {model || "Add a model"}
            </button>
          </span>
          <button
            type="button"
            aria-label="Hold to talk"
            aria-pressed={voice === "listening"}
            aria-keyshortcuts="Control+Space"
            title="Hold to talk (Ctrl+Space)"
            disabled={busy || voice === "writing"}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              // The button keeps the pointer, so letting go anywhere is heard here.
              event.currentTarget.setPointerCapture(event.pointerId);
              onTalk();
            }}
            onPointerUp={onLetGo}
            onPointerCancel={onLetGo}
            // A screen reader presses a button without holding it: one press opens the microphone, the next closes it.
            onClick={(event) => {
              if (event.detail === 0) (voice === "listening" ? onLetGo : onTalk)();
            }}
            onKeyDown={(event) => {
              if (!held(event.key)) return;
              event.preventDefault();
              if (!event.repeat) onTalk();
            }}
            onKeyUp={(event) => held(event.key) && onLetGo()}
            onBlur={onLetGo}
            className={clsx("btn btn-plain size-8 shrink-0 rounded-[10px] p-0", voice === "listening" && "hearing")}
          >
            {voice === "writing" ? <span aria-hidden="true" className="thinking size-3.5" /> : <Mic size={14} strokeWidth={2.2} />}
          </button>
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
