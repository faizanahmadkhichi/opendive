import { useCallback, useEffect, useRef, useState } from "react";
import { CommandBox } from "@/components/command-box";
import { ScreenView } from "@/components/screen-view";
import { StepList, type Entry } from "@/components/step-list";
import { TitleBar } from "@/components/title-bar";
import { type Desktop, type Mode, messageOf, type Point, type Shot, type Spot } from "@/lib/desktop";

/** The whole window: a picture of the screen, the steps run on it, and one box to ask for the next. */
export function Panel({ desktop }: { desktop: Desktop }) {
  const [mode, setMode] = useState<Mode>("dry-run");
  const [shot, setShot] = useState<Shot | null>(null);
  const [looking, setLooking] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [aim, setAim] = useState<Spot | null>(null);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    let current = true;
    desktop.mode().then(
      (mode) => current && setMode(mode),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [desktop]);

  const look = useCallback(async () => {
    setLooking(true);
    try {
      setShot(await desktop.look());
      // The old mark was a place on the old picture.
      setAim(null);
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
    const command = line.trim();
    if (!command) return;
    setBusy(true);
    try {
      const step = await desktop.act(command);
      setEntries((entries) => [...entries, { id: nextId.current++, step }]);
      setLine("");
      setError("");
      // Something on the screen may have changed, so the picture is taken again.
      if (step.performed) await look();
      setAim(step.spot);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
      box.current?.focus();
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
          <StepList entries={entries} />
        </div>
        <CommandBox ref={box} value={line} mode={mode} busy={busy} error={error} onChange={setLine} onMode={changeMode} onRun={run} />
      </div>
    </main>
  );
}
