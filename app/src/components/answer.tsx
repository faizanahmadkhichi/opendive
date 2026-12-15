/** The quick answers to a question the goal waits on. Anything else is written in the box under them. */
export function Answer({ onAnswer }: { onAnswer: (words: string) => void }) {
  return (
    <div role="group" aria-label="Answer" className="arrive flex items-center gap-2 px-2 pb-2.5">
      <span className="min-w-0 flex-1 text-[12px] text-muted-foreground">Or write an answer.</span>
      <button type="button" onClick={() => onAnswer("No")} className="btn btn-plain">
        No
      </button>
      <button type="button" onClick={() => onAnswer("Yes")} className="btn btn-ink">
        Yes
      </button>
    </div>
  );
}
