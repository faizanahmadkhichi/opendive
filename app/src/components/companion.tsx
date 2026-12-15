import { useEffect, useState } from "react";
import type { Spot, Step, Subscribe } from "@/lib/desktop";
import { stepTitle } from "@/lib/steps";

/** How long the companion stays after the last step. */
const REST_AFTER_MS = 4000;

/** Past these fractions of the screen, the caption moves to the pointer's other side. */
const FLIP_ACROSS = 0.72;
const FLIP_DOWN = 0.86;

/**
 * The pointer opendive draws over the screen, with a caption saying what it is doing. It flies to
 * where each step acts, rings when a click really happened, and fades when there is nothing to show.
 */
export function Companion({ subscribe, restAfterMs = REST_AFTER_MS }: { subscribe: Subscribe; restAfterMs?: number }) {
  const [step, setStep] = useState<Step | null>(null);
  // Where it is. A step with no place (typing, waiting) leaves it where it was.
  const [place, setPlace] = useState<Spot>({ x: 0.5, y: 0.55 });
  const [awake, setAwake] = useState(false);
  const [rings, setRings] = useState(0);

  useEffect(() => {
    let rest: ReturnType<typeof setTimeout> | undefined;
    const stop = subscribe((next) => {
      setStep(next);
      if (next.spot) setPlace(next.spot);
      if (next.performed && next.command.kind === "click") setRings((count) => count + 1);
      setAwake(true);
      clearTimeout(rest);
      rest = setTimeout(() => setAwake(false), restAfterMs);
    });
    return () => {
      stop();
      clearTimeout(rest);
    };
  }, [subscribe, restAfterMs]);

  return (
    <div
      className="companion"
      data-awake={awake}
      data-side={place.x > FLIP_ACROSS ? "left" : "right"}
      data-rise={place.y > FLIP_DOWN}
      style={{ transform: `translate3d(${place.x * 100}vw, ${place.y * 100}vh, 0)` }}
    >
      <svg className="companion-pointer" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <path d="M2.2 1.6 21.6 10a1 1 0 0 1-.1 1.88l-7.3 2.3-2.3 7.3a1 1 0 0 1-1.88.1L1.6 2.2a.46.46 0 0 1 .6-.6Z" fill="#18181b" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      {rings > 0 && <span key={rings} className="companion-ring" />}
      {step && (
        <p key={step.line} className="companion-caption" role="status">
          {stepTitle(step.command)}
          {!step.performed && <small>Dry-run: nothing was touched</small>}
        </p>
      )}
    </div>
  );
}
