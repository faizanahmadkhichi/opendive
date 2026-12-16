/** The quick answers to a question the goal waits on. Anything else is written in the box under them. */
export function Answer({ hint = "Or write an answer.", onNo, onYes }: { hint?: string; onNo: () => void; onYes: () => void }) {
  return (
    <div role="group" aria-label="Answer" className="arrive flex items-center gap-2 px-2 pb-2.5">
      <span className="min-w-0 flex-1 text-[12px] text-muted-foreground">{hint}</span>
      <button type="button" onClick={onNo} className="btn btn-plain">
        No
      </button>
      <button type="button" onClick={onYes} className="btn btn-ink">
        Yes
      </button>
    </div>
  );
}
