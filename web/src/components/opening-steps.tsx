import { Plus } from "lucide-react";
import { SYSTEMS, type System } from "@/lib/installers";

/** How to get an unsigned installer past each system's warning, a step at a time. */
const OPENING: Record<System, string[]> = {
  windows: [
    "If the browser holds the file back as not commonly downloaded, choose Keep.",
    "Open the installer. When “Windows protected your PC” comes up, choose More info, then Run anyway.",
    "Go through the installer. When Windows asks whether an unknown publisher may make changes, choose Yes.",
  ],
  macos: [
    "Open the .dmg and drag opendive into Applications.",
    "Open opendive. macOS says Apple could not verify it: choose Done.",
    "Open System Settings, then Privacy & Security. Scroll down to “opendive was blocked” and choose Open Anyway.",
    "Choose Open Anyway once more and confirm with your password or Touch ID. macOS asks only this once.",
    "On macOS 14 or earlier, steps 3 and 4 are shorter: Control-click opendive in Applications and choose Open.",
  ],
};

/** The steps for each system, folded away until asked for. */
export function OpeningSteps() {
  return (
    <div className="divide-y border-y">
      {(Object.keys(SYSTEMS) as System[]).map((system) => (
        <details key={system} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 font-medium [&::-webkit-details-marker]:hidden">
            Opening it on {SYSTEMS[system].name}
            <Plus size={16} aria-hidden className="shrink-0 text-muted-foreground transition-transform duration-300 ease-land group-open:rotate-45" />
          </summary>
          <ol className="list-decimal space-y-1.5 pb-4 pl-[1.15rem] text-muted-foreground">
            {OPENING[system].map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </details>
      ))}
    </div>
  );
}
