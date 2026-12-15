"use client";

import clsx from "clsx";
import { Check, CircleHelp, CornerDownRight, Mic } from "lucide-react";
import { useState } from "react";

/** What it does besides clicking: each tile is a piece of the app's own window, with a short name. */
export function Abilities() {
  return (
    <div className="mt-10 grid gap-3 sm:grid-cols-2">
      <Tile name="Just talk" about="Press once. It sends what you say when you pause.">
        <Talk />
      </Tile>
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
      <Tile name="Take the mouse back" about="Move it and opendive waits until you let go.">
        <Busy>Waiting while you use the mouse</Busy>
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
