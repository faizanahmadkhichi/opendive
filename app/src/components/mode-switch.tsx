import { Choice } from "@/components/ui";
import type { Mode } from "@/lib/desktop";

const MODES: { value: Mode; label: string }[] = [
  { value: "dry-run", label: "Dry-run" },
  { value: "drive", label: "Drive" },
];

/** What each mode does, in one line. */
export const MODE_ABOUT: Record<Mode, string> = {
  "dry-run": "Dry-run shows where it would act. Nothing is clicked or typed.",
  drive: "Drive uses your real mouse and keyboard.",
};

/** Dry-run or Drive. */
export function ModeSwitch({ mode, disabled = false, onChange }: { mode: Mode; disabled?: boolean; onChange: (mode: Mode) => void }) {
  return <Choice label="Mode" options={MODES} value={mode} disabled={disabled} className="w-[148px]" onChange={onChange} />;
}
