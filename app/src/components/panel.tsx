import { useCallback, useEffect, useRef, useState } from "react";
import { Answer } from "@/components/answer";
import { CommandBox } from "@/components/command-box";
import { ScreenView } from "@/components/screen-view";
import { SettingsView } from "@/components/settings-view";
import { StepList, type Entry, type EntryBody } from "@/components/step-list";
import { TitleBar } from "@/components/title-bar";
import { type Desktop, type Ending, type Mode, messageOf, type Point, type Shot, type Spot, type Voice } from "@/lib/desktop";
import { add as plus, NOTHING, spentText } from "@/lib/spent";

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
  // The person has the mouse, and the goal waits until they have let go of it.
  const [waiting, setWaiting] = useState(false);
  // The goal has asked something, and waits until something is said back.
  const [asked, setAsked] = useState(false);
  // Whether the Esc key will stop the goal being worked on. Another program may hold that key.
  const [escStops, setEscStops] = useState(false);
  const [stopping, setStopping] = useState(false);
  // What the goal being worked on has cost so far.
  const [spent, setSpent] = useState(NOTHING);
  const [error, setError] = useState("");
  const [voice, setVoice] = useState<Voice>("off");
  // The settings of the model are shown in place of everything under the title bar.
  const [settingsOpen, setSettingsOpen] = useState(false);
  // The microphone being opened or open, from one press of its button or key until the next.
  const talking = useRef<Promise<void> | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  // Whether anything was really done to the screen since the picture was taken.
  const touched = useRef(false);
  // Where the newest step pointed, for `run` to read once it has finished waiting.
  const lastSpot = useRef<Spot | null>(null);
  // What the goal has cost and everything spent, for `run` to read once the goal has ended.
  const costs = useRef({ goal: NOTHING, total: NOTHING });
  // The goal that was sent, until the model is first asked about it: then it goes into the list.
  const goal = useRef("");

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
            if (progress.turn === 1) {
              // The goal is with the model now. The box is free for what the person says next.
              add({ kind: "said", text: goal.current });
              setLine("");
            }
            setWorking(true);
            setAsking(true);
            setWaiting(false);
            setAsked(false);
            setEscStops(progress.esc);
            break;
          case "step":
            setAsking(false);
            add({ kind: "step", step: progress.step });
            if (progress.step.command.kind === "ask") {
              // In dry-run the question is only shown: nothing waits for an answer.
              setAsked(progress.step.performed);
              break;
            }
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
          case "waiting":
            setAsking(false);
            setWaiting(true);
            break;
          case "spent":
            costs.current = { goal: plus(costs.current.goal, progress.spent), total: progress.total };
            setSpent(costs.current.goal);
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
    goal.current = sent;
    costs.current.goal = NOTHING;
    setSpent(NOTHING);
    try {
      const ending = await desktop.send(sent);
      const note = ending ? endingNote(ending) : "";
      if (note) add({ kind: "note", text: note });
      // What was written since, for the next goal, stays.
      setLine((now) => (now.trim() === sent ? "" : now));
      setError("");
    } catch (failure) {
      setError(messageOf(failure));
      // The goal is put back to be sent again, unless something else was written since.
      setLine((now) => now || sent);
    } finally {
      // However it ended, it was paid for.
      const cost = spentText(costs.current.goal);
      if (cost) add({ kind: "spent", text: `Spent ${cost} · ${spentText(costs.current.total)} in all` });
      setBusy(false);
      setWorking(false);
      setAsking(false);
      setWaiting(false);
      setAsked(false);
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

  /** Says more to the goal being worked on: what is written in the box, or an answer to what it asked. */
  async function steer(words: string) {
    if (!words) return;
    try {
      // When the goal ended in that moment nobody heard it: the words stay, to be sent as the next goal.
      if (!(await desktop.steer(words))) return;
      add({ kind: "said", text: words });
      setAsked(false);
      setLine((now) => (now.trim() === words ? "" : now));
      setError("");
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  const talk = useCallback(() => {
    // While a goal is worked on the microphone is for saying more to it.
    if (talking.current || (busy && !working) || settingsOpen || voice !== "off") return;
    const opened = desktop.listen();
    talking.current = opened;
    setVoice("listening");
    setError("");
    // A microphone that cannot be opened is said at once, not when the person has finished talking to it.
    opened.catch((failure: unknown) => {
      if (talking.current !== opened) return;
      talking.current = null;
      setVoice("off");
      setError(messageOf(failure));
    });
  }, [desktop, busy, working, settingsOpen, voice]);

  const letGo = useCallback(async () => {
    const opened = talking.current;
    if (!opened) return;
    talking.current = null;
    setVoice("writing");
    try {
      await opened;
      const words = await desktop.heard();
      // The words go where typing would put them: after what is already written.
      if (words) setLine((line) => (line.trim() ? `${line.trimEnd()} ${words}` : words));
      setError(words ? "" : "Nothing was heard. Press the microphone, speak, and press it again.");
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setVoice("off");
      box.current?.focus();
    }
  }, [desktop]);

  /** One press opens the microphone, the next closes it and has what it heard written down. */
  const pressTalk = useCallback(() => {
    if (talking.current) void letGo();
    else talk();
  }, [talk, letGo]);

  // Ctrl+Space, anywhere in the window, is the microphone button.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !event.ctrlKey) return;
      event.preventDefault();
      // A key that is held says so again and again: it is one press.
      if (!event.repeat) pressTalk();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [pressTalk]);

  function closeSettings(changed: boolean) {
    setSettingsOpen(false);
    if (!changed) return;
    // Whatever went wrong before was said about the old setup.
    setError("");
    desktop.model().then(setModel, () => setModel(""));
  }

  function pick(place: Point) {
    setLine(`click ${place.x} ${place.y}`);
    setError("");
    box.current?.focus();
  }

  return (
    <main className="flex h-full flex-col">
      <TitleBar onMinimize={desktop.minimize} onClose={desktop.close} />
      {settingsOpen && <SettingsView desktop={desktop} onDone={closeSettings} />}
      <div className={settingsOpen ? "hidden" : "flex min-h-0 flex-1 flex-col px-3 pb-3"}>
        <ScreenView shot={shot} looking={looking} aim={aim} onLook={look} onPick={pick} />
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          <StepList entries={entries} status={waiting ? "Waiting while you use the mouse" : asking ? "Looking at the screen" : ""} />
        </div>
        {working && asked && !stopping && <Answer onAnswer={(words) => void steer(words)} />}
        <CommandBox
          ref={box}
          value={line}
          mode={mode}
          model={model}
          busy={busy}
          stoppable={working}
          stopping={stopping}
          escStops={escStops}
          spent={spentText(spent)}
          voice={voice}
          error={error}
          onChange={setLine}
          onMode={changeMode}
          onRun={() => void (working ? steer(line.trim()) : run())}
          onStop={() => void desktop.stop()}
          onTalk={pressTalk}
          onModel={() => setSettingsOpen(true)}
        />
      </div>
    </main>
  );
}
