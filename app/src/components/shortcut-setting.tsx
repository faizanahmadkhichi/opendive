import { RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { type Desktop, messageOf, type Shortcut } from "@/lib/desktop";
import { isModifier, keysOf } from "@/lib/shortcut";

/**
 * The shortcut that shows the panel from any program. Pressing it here waits for the keys to use
 * instead, which work at once. Esc leaves it as it was.
 */
export function ShortcutSetting({ desktop }: { desktop: Desktop }) {
  const [shortcut, setShortcut] = useState<Shortcut | null>(null);
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let current = true;
    desktop.shortcut().then(
      (shortcut) => current && setShortcut(shortcut),
      (failure: unknown) => current && setProblem(messageOf(failure)),
    );
    return () => {
      current = false;
    };
  }, [desktop]);

  function change(keys: string | null) {
    setRecording(false);
    setProblem("");
    desktop.setShortcut(keys).then(setShortcut, (failure: unknown) => setProblem(messageOf(failure)));
  }

  useEffect(() => {
    if (!recording) return;
    // The keys go nowhere else while they are waited for.
    const down = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat || isModifier(event)) return;
      if (event.key === "Escape" && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) setRecording(false);
      else change(keysOf(event));
    };
    // Keys another program holds never get here: only the Ctrl or Alt held with them does.
    const up = (event: KeyboardEvent) => {
      event.preventDefault();
      if (isModifier(event)) setProblem("Nothing yet. Another program may hold those keys.");
    };
    const stop = () => setRecording(false);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", stop);
    };
  });

  if (!shortcut && !problem) return null;
  const note = problem || (shortcut?.taken ? "Another program holds these keys. Choose others." : "");
  return (
    <div className="mt-3 rounded-2xl bg-surface px-4 py-3 shadow-float">
      <div className="flex items-center gap-1.5">
        <span className="flex-1 text-[12px] font-medium">Show opendive</span>
        {shortcut && !shortcut.usual && !recording && (
          <button
            type="button"
            aria-label="Use the default shortcut"
            title="Use the default"
            onClick={() => change(null)}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <RotateCcw size={13} />
          </button>
        )}
        {shortcut && (
          <Button
            aria-label={recording ? "Press the new keys" : `Change the shortcut, ${shortcut.keys}`}
            title={recording ? "Esc to cancel" : "Change"}
            // A shortcut with Space in it, tried out here, is not a press of this button.
            onKeyDown={(event) => (event.ctrlKey || event.altKey || event.metaKey) && event.preventDefault()}
            onClick={() => {
              setProblem("");
              setRecording(!recording);
            }}
          >
            {recording ? "Press keys" : shortcut.keys}
          </Button>
        )}
      </div>
      {note && (
        <p role="alert" className="mt-1.5 text-[11.5px] leading-snug text-danger select-text">
          {note}
        </p>
      )}
    </div>
  );
}
