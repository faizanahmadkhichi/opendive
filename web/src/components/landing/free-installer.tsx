import { Check, Download } from "lucide-react";
import Link from "next/link";
import { InstallerNotes } from "@/components/landing/pricing-plans";

const FEATURES = ["The installer: no build tools", "For Windows and macOS", "Your own key, model and provider"];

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
        {/* The account page asks a visitor who is signed out to sign in first. */}
        <Link href="/account" className="btn btn-ink mt-7 w-full">
          <Download size={14} /> Download
        </Link>
        <p className="mt-3 text-center text-[13px] text-muted-foreground">Sign in with your email. No card.</p>
      </div>

      <InstallerNotes />
    </div>
  );
}
