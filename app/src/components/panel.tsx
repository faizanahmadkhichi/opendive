import { useCallback, useEffect, useRef, useState } from "react";
import { Answer } from "@/components/answer";
import { CommandBox } from "@/components/command-box";
import { ScreenView } from "@/components/screen-view";
import { ModelSettings } from "@/components/model-settings";
import { SettingsView } from "@/components/settings-view";
import { StepList, type Entry, type EntryBody } from "@/components/step-list";
import { TitleBar } from "@/components/title-bar";
import { VoiceOffer } from "@/components/voice-offer";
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

/** Whether the words are a plain yes, and nothing more. */
const isYes = (words: string) => /^(yes|yeah|yep|ok|okay)[.!]?$/i.test(words.trim());

/** The whole window: a picture of the screen, what was done on it, and one box to ask for the next thing. */
export function Panel({ desktop }: { desktop: Desktop }) {
  const [mode, setMode] = useState<Mode>("drive");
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
  // The risky step that waits for a yes, by the number of its question.
  const [approval, setApproval] = useState<number | null>(null);
  // Whether the Esc key will stop the goal being worked on. Another program may hold that key.
  const [escStops, setEscStops] = useState(false);
  const [stopping, setStopping] = useState(false);
  // What the goal being worked on has cost so far.
  const [spent, setSpent] = useState(NOTHING);
  const [error, setError] = useState("");
  const [voice, setVoice] = useState<Voice>("off");
  // The voice file is missing: the person is asked whether to download it, or it is how far that is.
  const [offer, setOffer] = useState<"asked" | number | null>(null);
  // What is shown in place of everything under the title bar: the last of these. Back leaves the one before it.
  const [pages, setPages] = useState<("settings" | "model")[]>([]);
  const page = pages.at(-1);
  const settingsOpen = page !== undefined;
  // The version that came after this one, when the website says one did.
  const [newer, setNewer] = useState("");
  // The microphone being opened, so that it is not closed before it is open.
  const opening = useRef<Promise<unknown>>(Promise.resolve());
  // The download of the voice file that is waited for. One that was cancelled no longer is.
  const getting = useRef<Promise<boolean> | null>(null);
  // What to do with words the microphone heard, as things are now.
  const hear = useRef<(words: string) => void>(() => {});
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
    desktop.update().then(
      (newer) => current && setNewer(newer ?? ""),
      // Not knowing of a newer version is no trouble.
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
              // A goal that was said left the box alone, and what is being written there stays.
              setLine((now) => (now.trim() === goal.current ? "" : now));
            }
            setWorking(true);
            setAsking(true);
            setWaiting(false);
            setAsked(false);
            setApproval(null);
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
          case "approval":
            setAsking(false);
            setApproval(progress.id);
            add({ kind: "asked", text: progress.question });
            break;
          case "spent":
            costs.current = { goal: plus(costs.current.goal, progress.spent), total: progress.total };
            setSpent(costs.current.goal);
            break;
          case "stopping":
            setStopping(true);
            break;
          case "writing":
            setVoice((voice) => (voice === "off" ? voice : "writing"));
            break;
          case "heard":
            setVoice((voice) => (voice === "off" ? voice : "listening"));
            hear.current(progress.words);
            break;
          case "unheard":
            setVoice((voice) => (voice === "off" ? voice : "listening"));
            setError(progress.message);
            break;
          case "fetching":
            setOffer((offer) => (typeof offer === "number" ? progress.percent : offer));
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

  async function run(sent: string) {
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
      setApproval(null);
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

  /**
   * Says more to the goal being worked on: what is written in the box, or an answer to what it asked.
   * False when the goal did not get the words.
   */
  async function steer(words: string): Promise<boolean> {
    if (!words) return false;
    try {
      // When the goal ended in that moment nobody heard it: the words stay, to be sent as the next goal.
      if (!(await desktop.steer(words))) return false;
      add({ kind: "said", text: words });
      setAsked(false);
      setApproval(null);
      setLine((now) => (now.trim() === words ? "" : now));
      setError("");
      return true;
    } catch (failure) {
      setError(messageOf(failure));
      return false;
    }
  }

  /** Lets the risky step that waits go ahead, and no other. */
  async function approve(id: number) {
    setApproval(null);
    setLine((now) => (isYes(now) ? "" : now));
    add({ kind: "said", text: "Yes" });
    try {
      await desktop.approve(id);
      setError("");
    } catch (failure) {
      setApproval(id);
      setError(messageOf(failure));
    }
  }

  /** Puts words where typing would put them: after what is already written. */
  const write = (words: string) => setLine((line) => (line.trim() ? `${line.trimEnd()} ${words}` : words));

  // What was said goes where the same words would go from the box, with nothing pressed: to the
  // goal being worked on, or else as a new goal. Where neither can take them, they are written down.
  useEffect(() => {
    hear.current = (words) => {
      if (voice === "off" || !words) return;
      // It may have come from a film or from someone else, so a risky step takes a press.
      if (approval !== null && isYes(words)) return setError("Press Yes to allow it.");
      if (working) void steer(words).then((taken) => taken || write(words));
      else if (busy || settingsOpen) write(words);
      else void run(words);
    };
  });

  /** One press opens the microphone, which then listens until the next press closes it. */
  const pressTalk = useCallback(() => {
    if (settingsOpen || typeof offer === "number") return;
    if (voice !== "off") {
      setVoice("off");
      void opening.current.then(
        () => desktop.stopListening(),
        () => {},
      );
      return;
    }
    const opened = desktop.listen();
    opening.current = opened;
    setVoice("listening");
    setError("");
    setOffer(null);
    opened.then(
      (open) => {
        if (open || opening.current !== opened) return;
        setVoice("off");
        setOffer("asked");
      },
      (failure: unknown) => {
        if (opening.current !== opened) return;
        setVoice("off");
        setError(messageOf(failure));
      },
    );
  }, [desktop, settingsOpen, voice, offer]);

  /** Gets the voice file. The microphone stays closed after it: the person may have turned to something else. */
  async function getVoice() {
    setOffer(0);
    setError("");
    const got = desktop.getVoice();
    getting.current = got;
    let failed = "";
    const done = await got.catch((failure: unknown) => {
      failed = messageOf(failure);
      return false;
    });
    if (getting.current !== got) return;
    setOffer(null);
    if (failed) setError(failed);
    if (done) add({ kind: "note", text: "Voice is ready. Press the microphone to talk." });
  }

  /** What is on its way still has to come before the download ends, and nobody waits for that. */
  function cancelVoice() {
    getting.current = null;
    setOffer(null);
    void desktop.cancelVoice();
  }

  // Ctrl+Space, anywhere in the window, is the microphone button.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      // A key that is held says so again and again: it is one press.
      if (!event.repeat) pressTalk();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [pressTalk]);

  // The shortcut or the tray has shown the panel. The settings stay shut under a goal, as they do in the panel.
  useEffect(
    () =>
      desktop.onOpen((opening) => {
        if (opening === "box") box.current?.focus();
        else if (!busy) setPages(["settings"]);
      }),
    [desktop, busy],
  );

  const back = () => setPages((pages) => pages.slice(0, -1));

  function leaveModel(changed: boolean) {
    back();
    if (!changed) return;
    // Whatever went wrong before was said about the old setup.
    setError("");
    setOffer((offer) => (offer === "asked" ? null : offer));
    desktop.model().then(setModel, () => setModel(""));
  }

  function pick(place: Point) {
    setLine(`click ${place.x} ${place.y}`);
    setError("");
    box.current?.focus();
  }

  return (
    <main className="flex h-full flex-col">
      <TitleBar newer={newer} onUpdate={() => void desktop.getUpdate().catch((failure: unknown) => setError(messageOf(failure)))} onSettings={busy ? null : () => setPages(settingsOpen ? [] : ["settings"])} onMinimize={desktop.minimize} onClose={desktop.close} />
      {page === "settings" && <SettingsView desktop={desktop} model={model} onModel={() => setPages(["settings", "model"])} onBack={back} />}
      {page === "model" && <ModelSettings desktop={desktop} onDone={leaveModel} />}
      <div className={settingsOpen ? "hidden" : "flex min-h-0 flex-1 flex-col px-3 pb-3"}>
        <ScreenView shot={shot} looking={looking} aim={aim} onLook={look} onPick={pick} />
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          <StepList entries={entries} status={approval !== null && !stopping ? "Waiting for your approval" : waiting ? "Waiting while you use the mouse" : asking ? "Looking at the screen" : ""} />
        </div>
        {working && asked && !stopping && <Answer onNo={() => void steer("No")} onYes={() => void steer("Yes")} />}
        {working && approval !== null && !stopping && <Answer hint="Or say what to do instead." onNo={() => void steer("No")} onYes={() => void approve(approval)} />}
        {offer !== null && <VoiceOffer percent={offer === "asked" ? null : offer} onGet={() => void getVoice()} onLeave={() => setOffer(null)} onCancel={cancelVoice} />}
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
          onRun={() => void (approval !== null && isYes(line) ? approve(approval) : working ? steer(line.trim()) : run(line.trim()))}
          onStop={() => void desktop.stop()}
          onTalk={pressTalk}
          onModel={() => setPages(["model"])}
        />
      </div>
    </main>
  );
}
