import { useCallback, useEffect, useRef, useState } from "react";
import { CommandBox } from "@/components/command-box";
import { ScreenView } from "@/components/screen-view";
import { StepList, type Entry, type EntryBody } from "@/components/step-list";
import { TitleBar } from "@/components/title-bar";
import { type Desktop, type Ending, type Mode, messageOf, type Point, type Shot, type Spot } from "@/lib/desktop";

/** What a run that ended without finishing leaves in the list. A run that finished has said so itself. */
function endingNote(ending: Ending): string {
  switch (ending.reason) {
    case "stopped":
      return "Stopped";
    case "out-of-turns":
      return "Gave up: it did not finish in the turns it has";
    case "done":
    case "shown":
      return "";
  }
}

/** The whole window: a picture of the screen, what was done on it, and one box to ask for the next thing. */
export function Panel({ desktop }: { desktop: Desktop }) {
  const [mode, setMode] = useState<Mode>("dry-run");
  const [model, setModel] = useState("");
  const [shot, setShot] = useState<Shot | null>(null);
  const [looking, setLooking] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [aim, setAim] = useState<Spot | null>(null);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  // A goal is with the model: it is being asked, or its commands are being carried out.
  const [working, setWorking] = useState(false);
  const [asking, setAsking] = useState(false);
  // Whether the Esc key will stop the goal being worked on. Another program may hold that key.
  const [escStops, setEscStops] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  // Whether anything was really done to the screen since the picture was taken.
  const touched = useRef(false);
  // Where the newest step pointed, for `run` to read once it has finished waiting.
  const lastSpot = useRef<Spot | null>(null);

  const add = useCallback((entry: EntryBody) => setEntries((entries) => [...entries, { id: nextId.current++, ...entry }]), []);

  useEffect(() => {
    let current = true;
    desktop.mode().then(
      (mode) => current && setMode(mode),
      () => {},
    );
    desktop.model().then(
      (model) => current && setModel(model),
      // With no model set up, a goal says why when it is sent.
      () => {},
    );
    return () => {
      current = false;
    };
  }, [desktop]);

  useEffect(
    () =>
      desktop.onProgress((progress) => {
        switch (progress.kind) {
          case "asking":
            setWorking(true);
            setAsking(true);
            setEscStops(progress.esc);
            break;
          case "step":
            setAsking(false);
            add({ kind: "step", step: progress.step });
            if (progress.step.performed) touched.current = true;
            if (progress.step.spot) {
              lastSpot.current = progress.step.spot;
              setAim(progress.step.spot);
            }
            break;
          case "problem":
            setAsking(false);
            add({ kind: "note", text: `Skipped: ${progress.line}`, about: progress.message });
            break;
          case "stopping":
            setStopping(true);
            break;
        }
      }),
    [desktop, add],
  );

  const look = useCallback(async () => {
    setLooking(true);
    try {
      setShot(await desktop.look());
      // The old mark was a place on the old picture.
      setAim(null);
      touched.current = false;
      setError("");
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setLooking(false);
    }
  }, [desktop]);

  async function changeMode(next: Mode) {
    try {
      await desktop.setMode(next);
      setMode(next);
      setError("");
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  async function run() {
    const sent = line.trim();
    if (!sent) return;
    setBusy(true);
    try {
      const ending = await desktop.send(sent);
      const note = ending ? endingNote(ending) : "";
      if (note) add({ kind: "note", text: note });
      setLine("");
      setError("");
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
      setWorking(false);
      setAsking(false);
      setStopping(false);
      box.current?.focus();
    }
    // Something on the screen may have changed, so the picture is taken again. The mark of the
    // last step is put back on it: `look` clears it.
    if (touched.current) {
      await look();
      setAim(lastSpot.current);
    }
  }

  function pick(place: Point) {
    setLine(`click ${place.x} ${place.y}`);
    setError("");
    box.current?.focus();
  }

  return (
    <main className="flex h-full flex-col">
      <TitleBar onMinimize={desktop.minimize} onClose={desktop.close} />
      <div className="flex min-h-0 flex-1 flex-col px-3 pb-3">
        <ScreenView shot={shot} looking={looking} aim={aim} onLook={look} onPick={pick} />
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          <StepList entries={entries} asking={asking} />
        </div>
        <CommandBox
          ref={box}
          value={line}
          mode={mode}
          model={model}
          busy={busy}
          stoppable={working}
          stopping={stopping}
          escStops={escStops}
          error={error}
          onChange={setLine}
          onMode={changeMode}
          onRun={run}
          onStop={() => void desktop.stop()}
        />
      </div>
    </main>
  );
}
