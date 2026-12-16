import { Check } from "lucide-react";
import Link from "next/link";
import { InstallerNotes } from "@/components/landing/pricing-plans";
import { OpeningSteps } from "@/components/opening-steps";
import { SystemMark } from "@/components/system-mark";
import { SYSTEMS, type System } from "@/lib/installers";

const FEATURES = ["Free, no account or card", "No build tools", "Your ChatGPT plan or your own key"];

/** The way to the installer while it is free (FREE_FOR_NOW in src/lib/pricing.ts), in place of the plans. */
export function FreeInstaller() {
  return (
    <div>
      <div className="lit mx-auto max-w-2xl rounded-[20px] bg-surface p-5 text-left ring-1 ring-black/[0.07] sm:p-7 dark:ring-white/[0.08]">
        <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
          {(Object.keys(SYSTEMS) as System[]).map((system) => (
            <Link key={system} href={`/download/${system}`} className="btn btn-ink h-12 gap-2.5 rounded-[10px] text-[15px]">
              <SystemMark system={system} /> Download for {SYSTEMS[system].name}
            </Link>
          ))}
        </div>
        <ul className="my-5 flex flex-col gap-x-6 gap-y-2 text-sm text-muted-foreground sm:flex-row sm:justify-center">
          {FEATURES.map((feature) => (
            <li key={feature} className="flex items-center gap-2">
              <Check size={15} className="shrink-0" />
              {feature}
            </li>
          ))}
        </ul>
        <div className="text-sm">
          <OpeningSteps />
        </div>
      </div>

      <InstallerNotes />
    </div>
  );
}
