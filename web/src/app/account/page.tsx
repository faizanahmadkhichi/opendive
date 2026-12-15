import type { Metadata } from "next";
import { Download, Plus, RefreshCw } from "lucide-react";
import { redirect } from "next/navigation";
import { leave } from "@/app/sign-in/actions";
import { TextPage } from "@/components/text-page";
import { currentUser } from "@/lib/auth";
import { SYSTEMS, type System } from "@/lib/installers";
import { installers, standing } from "@/lib/plan";
import { CHECKOUT, FREE_FOR_NOW, INSTALLER_PRICE } from "@/lib/pricing";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

const day = (time: number) => new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(time);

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

/** For the signed-in visitor only: who they are, what they have bought, and the way to get it. */
export default async function AccountPage({ searchParams }: { searchParams: Promise<{ unconfirmed?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");

  const { paid, lapsed } = await standing(user.id);
  const found = await installers();
  // A payment Dodo has not said yes to yet (/paid): it can be asked again.
  const { unconfirmed } = await searchParams;

  return (
    <TextPage title="Account" intro={user.email}>
      {(paid || !FREE_FOR_NOW) && <h2>Plan</h2>}
      {paid && (
        <p>
          <strong>{paid.plan === "lifetime" ? "Lifetime" : "Yearly"}.</strong> {paid.until ? `Every new version until ${day(paid.until)}.` : "Every new version, for good."}
        </p>
      )}
      {paid || FREE_FOR_NOW ? (
        <>
          <h2>Download</h2>
          {!paid && <p>Free for now.</p>}
          <div className="flex flex-wrap gap-2.5">
            {(Object.keys(SYSTEMS) as System[]).map((system) => {
              const installer = found[system];
              return installer ? (
                // Not a Link: this is a file to save, not a page to open.
                <a key={system} href={`/download/${system}`} className="btn btn-ink">
                  <Download size={14} /> {SYSTEMS[system].name} <span className="opacity-60">{installer.version}</span>
                </a>
              ) : (
                <button key={system} type="button" disabled className="btn btn-plain">
                  {SYSTEMS[system].name}: not here yet
                </button>
              );
            })}
          </div>
          <p>opendive is not signed yet, so Windows and macOS cannot tell who made it and warn before they open it. Going on is your call: only do it with an installer from this page.</p>
          <div className="divide-y border-y">
            {(Object.keys(SYSTEMS) as System[]).map((system) => (
              <details key={system} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 font-medium [&::-webkit-details-marker]:hidden">
                  Opening it on {SYSTEMS[system].name}
                  <Plus size={16} aria-hidden className="shrink-0 text-muted-foreground transition-transform duration-300 ease-land group-open:rotate-45" />
                </summary>
                <ol className="pb-4 text-muted-foreground">
                  {OPENING[system].map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </details>
            ))}
          </div>
        </>
      ) : unconfirmed ? (
        <>
          <p>
            <strong>Payment not confirmed yet.</strong> Some payments take a minute. If you paid, check again.
          </p>
          <a href={`/paid?payment_id=${encodeURIComponent(unconfirmed)}`} className="btn btn-ink">
            <RefreshCw size={14} /> Check again
          </a>
        </>
      ) : (
        <>
          <p>{lapsed ? `Your year ended on ${day(lapsed)}.` : "No plan yet."}</p>
          {CHECKOUT && (
            // Not Links: they lead out of the site, to the checkout.
            /* eslint-disable @next/next/no-html-link-for-pages */
            <div className="flex flex-wrap gap-2.5">
              <a href="/buy/yearly" className="btn btn-plain">
                Yearly <span className="opacity-60">${INSTALLER_PRICE.yearly}</span>
              </a>
              <a href="/buy/lifetime" className="btn btn-ink">
                Lifetime <span className="opacity-60">${INSTALLER_PRICE.lifetime}</span>
              </a>
            </div>
            /* eslint-enable @next/next/no-html-link-for-pages */
          )}
        </>
      )}
      <form action={leave} className="pt-4">
        <button type="submit" className="btn btn-plain">
          Sign out
        </button>
      </form>
    </TextPage>
  );
}
