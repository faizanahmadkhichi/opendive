import { Button } from "@/components/ui";

/**
 * Asks before the voice file is downloaded, and then shows how far it is. Nothing is downloaded
 * until the person says so: most people write, or have a key, and never need it.
 */
export function VoiceOffer({
  percent,
  onGet,
  onLeave,
  onCancel,
}: {
  /** How much has come, from 0 to 100, or null while the person is asked. */
  percent: number | null;
  onGet: () => void;
  onLeave: () => void;
  onCancel: () => void;
}) {
  return (
    <section aria-label="Voice download" className="arrive mb-2 space-y-2.5 rounded-2xl bg-surface p-3 text-[12px] leading-snug shadow-float">
      {percent === null ? (
        <>
          <p className="select-text">
            To talk, opendive needs one download of 60 MB, from huggingface.co. What you say is then written down on this computer, and its sound is sent nowhere.
          </p>
          <div className="flex gap-2">
            <Button variant="ink" onClick={onGet}>
              Download
            </Button>
            <Button onClick={onLeave}>Not now</Button>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p>Downloading voice: {percent}%</p>
            <div role="progressbar" aria-label="Voice download" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
            </div>
          </div>
          <Button onClick={onCancel}>Cancel</Button>
        </div>
      )}
    </section>
  );
}
