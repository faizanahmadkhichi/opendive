import clsx from "clsx";
import { ScanEye } from "lucide-react";
import { Button } from "@/components/ui";
import type { Point, Shot, Spot } from "@/lib/desktop";
import { framePoint } from "@/lib/preview";

/** The last picture taken of the screen. Click it to point a command at that place. */
export function ScreenView({
  shot,
  looking,
  aim,
  onLook,
  onPick,
}: {
  shot: Shot | null;
  looking: boolean;
  /** Where the last step pointed, marked on the picture. */
  aim: Spot | null;
  onLook: () => void;
  onPick: (place: Point) => void;
}) {
  return (
    <section aria-label="Screen">
      <div className={clsx("relative aspect-video overflow-hidden rounded-xl bg-sheet shadow-raised", looking && "looking")}>
        {shot ? (
          <>
            <img
              src={shot.preview}
              alt="Your screen"
              draggable={false}
              className="size-full cursor-crosshair object-fill"
              onClick={(event) => {
                const place = framePoint(shot.frame, event.currentTarget.getBoundingClientRect(), { x: event.clientX, y: event.clientY });
                if (place) onPick(place);
              }}
            />
            {aim && (
              <span
                // A new key for each place, so the mark lands again.
                key={`${aim.x},${aim.y}`}
                data-aim
                className="aim pointer-events-none absolute size-3.5 rounded-full border-2 border-white bg-primary shadow-[0_0_0_1px_rgb(0_0_0/0.25),0_2px_6px_rgb(0_0_0/0.3)]"
                style={{ left: `${aim.x * 100}%`, top: `${aim.y * 100}%` }}
              />
            )}
            <button
              type="button"
              aria-label="Look again"
              title="Look again"
              onClick={onLook}
              disabled={looking}
              className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-[10px] bg-black/55 text-white backdrop-blur-md transition-[background-color,transform] duration-150 hover:bg-black/70 active:scale-95 disabled:opacity-60"
            >
              <ScanEye size={15} />
            </button>
          </>
        ) : (
          <div className="grid size-full place-items-center">
            <div className="text-center">
              <Button variant="ink" onClick={onLook} disabled={looking}>
                <ScanEye size={14} />
                {looking ? "Looking…" : "Look at the screen"}
              </Button>
              <p className="mt-3 text-[12px] text-muted-foreground">Then click the picture to pick a spot.</p>
            </div>
          </div>
        )}
      </div>
      <p className="mt-2 flex justify-between px-1 text-[11px] text-muted-foreground">
        {shot ? (
          <>
            <span className="font-mono">
              {shot.frame.width} × {shot.frame.height} · {shot.tookMs} ms
            </span>
            <span>Click the picture to pick a spot</span>
          </>
        ) : (
          // Keeps the line's height, so the window does not jump at the first look.
          <span>&nbsp;</span>
        )}
      </p>
    </section>
  );
}
