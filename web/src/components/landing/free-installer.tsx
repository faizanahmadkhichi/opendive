import { Check, Coffee, Download } from "lucide-react";
import { InstallerNotes } from "@/components/landing/pricing-plans";
import { OpeningSteps } from "@/components/opening-steps";
import { SYSTEMS, type System } from "@/lib/installers";
import { COFFEE_URL } from "@/lib/site";

const FEATURES = ["The installer: no build tools", "Free: no account, no card", "Your own key, model and provider"];

/** The way to the installer while it is free (FREE_FOR_NOW in src/lib/pricing.ts), in place of the plans. */
export function FreeInstaller() {
  return (
    <div>
      <div className="lit mx-auto max-w-md rounded-[20px] bg-surface p-7 text-left ring-1 ring-black/[0.07] dark:ring-white/[0.08]">
        <ul className="space-y-2.5 text-sm">
          {FEATURES.map((feature) => (
            <li key={feature} className="flex gap-2.5">
              <Check size={15} className="mt-0.5 shrink-0 text-muted-foreground" />
              {feature}
            </li>
          ))}
        </ul>
        <div className="mt-7 mb-6 grid grid-cols-2 gap-2.5">
          {(Object.keys(SYSTEMS) as System[]).map((system) => (
            // Not a Link: this is a file to save, not a page to open.
            <a key={system} href={`/download/${system}`} className="btn btn-ink">
              <Download size={14} /> {SYSTEMS[system].name}
            </a>
          ))}
        </div>
        <div className="text-sm">
          <OpeningSteps />
        </div>
        <a href={COFFEE_URL} target="_blank" rel="noopener noreferrer" className="btn btn-plain mt-6 w-full">
          <Coffee size={14} /> Buy me a coffee
        </a>
      </div>

      <InstallerNotes />
    </div>
  );
}
