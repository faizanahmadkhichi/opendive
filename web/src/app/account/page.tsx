import type { Metadata } from "next";
import { Download, LogOut, RefreshCw } from "lucide-react";
import { redirect } from "next/navigation";
import { CardPage } from "@/components/account/card-page";
import { CHECKOUT, INSTALLER_PRICE } from "@/lib/pricing";
import { installersIn, SYSTEMS, type System } from "@/server/installers";
import { currentAccount } from "@/server/session";
import { installersDir, standing } from "@/server/settings";
import { leave } from "./actions";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

const day = (time: number) => new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(time);

const card = "lit rounded-2xl bg-surface p-5 shadow-raised";

/** What the account has, and the way to get it: the downloads once it has paid, the plans until then. */
export default async function AccountPage({ searchParams }: { searchParams: Promise<{ unconfirmed?: string }> }) {
  const account = await currentAccount();
  if (!account) redirect("/sign-in");

  const { paid, lapsed } = await standing(account.id);
  const installers = installersIn(installersDir());
  // A payment Dodo has not said yes to yet (/paid): it can be asked again.
  const { unconfirmed } = await searchParams;

  return (
    <CardPage first="Your account." second={account.email}>
      {paid ? (
        <section className={card}>
          <h2 className="text-sm font-semibold">{paid.plan === "lifetime" ? "Lifetime plan" : "Yearly plan"}</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">{paid.until ? `Every new version until ${day(paid.until)}.` : "Every new version, for good."}</p>
          <div className="mt-5 grid gap-2">
            {(Object.keys(SYSTEMS) as System[]).map((system) => {
              const installer = installers[system];
              return installer ? (
                // Not a Link: this is a file to save, not a page to open.
                <a key={system} href={`/download/${system}`} className="btn btn-ink w-full">
                  <Download size={14} /> {SYSTEMS[system].name} <span className="opacity-60">{installer.version}</span>
                </a>
              ) : (
                <button key={system} type="button" disabled className="btn btn-plain w-full">
                  {SYSTEMS[system].name}: not here yet
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-[13px] text-muted-foreground">Not signed yet: Windows and macOS warn before they open it.</p>
        </section>
      ) : (
        <section className={card}>
          {unconfirmed ? (
            <>
              <h2 className="text-sm font-semibold">Payment not confirmed yet</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">Some payments take a minute. If you paid, check again.</p>
              <a href={`/paid?payment_id=${encodeURIComponent(unconfirmed)}`} className="btn btn-ink mt-5 w-full">
                <RefreshCw size={14} /> Check again
              </a>
            </>
          ) : (
            <>
              <h2 className="text-sm font-semibold">{lapsed ? `Your year ended on ${day(lapsed)}` : "No plan yet"}</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">{CHECKOUT ? "Pay, and the installer is here to download." : "The installer is not on sale yet."}</p>
              {CHECKOUT && (
                // Not Links: they lead out of the site, to the checkout.
                /* eslint-disable @next/next/no-html-link-for-pages */
                <div className="mt-5 grid grid-cols-2 gap-2">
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
        </section>
      )}

      <form action={leave} className="mt-6 text-center">
        <button type="submit" className="inline-flex items-center gap-1.5 rounded text-[13px] text-muted-foreground transition-colors hover:text-foreground">
          <LogOut size={13} /> Sign out
        </button>
      </form>
    </CardPage>
  );
}
