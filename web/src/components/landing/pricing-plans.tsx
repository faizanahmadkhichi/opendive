import { Check, Infinity as Forever, RefreshCw } from "lucide-react";
import { CHECKOUT, INSTALLER_PRICE } from "@/lib/pricing";

/** The two ways to pay for the installer. Without the payment links, each card says it is not on sale yet. */
const PLANS = [
  {
    id: "yearly" as const,
    name: "Yearly",
    about: "Pay by the year.",
    price: INSTALLER_PRICE.yearly,
    per: "/ year",
    billed: "Billed once a year",
    Icon: RefreshCw,
    tag: null,
    features: ["The installer: no build tools", "Every new version, for a year", "Your own key, model and provider"],
  },
  {
    id: "lifetime" as const,
    name: "Lifetime",
    about: "Pay once, keep it.",
    price: INSTALLER_PRICE.lifetime,
    per: "once",
    billed: "One payment, every new version",
    Icon: Forever,
    tag: "Pay once",
    features: ["The installer: no build tools", "Every new version, for good", "Your own key, model and provider"],
  },
];

export function PricingPlans() {
  return (
    <div>
      <div className="mx-auto grid max-w-4xl gap-3 text-left md:grid-cols-2">
        {PLANS.map(({ id, name, about, price, per, billed, Icon, tag, features }) => (
          <section key={id} aria-labelledby={`plan-${id}`} className="lit flex flex-col rounded-[20px] bg-surface p-7 ring-1 ring-black/[0.07] dark:ring-white/[0.08]">
            <div className="flex items-center justify-between gap-2">
              <h3 id={`plan-${id}`} className="flex items-center gap-2 text-[15px] font-medium">
                <Icon size={15} className={tag ? "text-primary-text" : "text-muted-foreground"} />
                {name}
              </h3>
              {tag && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary-text">{tag}</span>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{about}</p>
            <p className="mt-6 flex items-baseline gap-1.5">
              <span className="text-5xl font-normal tracking-[-0.045em] tabular-nums">${price}</span>
              <span className="text-sm text-muted-foreground">{per}</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{billed}</p>
            <ul className="mt-6 flex-1 space-y-2.5 border-t pt-6 text-sm">
              {features.map((feature) => (
                <li key={feature} className="flex gap-2.5">
                  <Check size={15} className="mt-0.5 shrink-0 text-muted-foreground" />
                  {feature}
                </li>
              ))}
            </ul>
            {CHECKOUT ? (
              // Not a Link: it leads out of the site, to the checkout.
              <a href={`/buy/${id}`} className={`btn ${tag ? "btn-ink" : "btn-plain"} mt-8 w-full`}>
                Buy
              </a>
            ) : (
              <button type="button" disabled className={`btn ${tag ? "btn-ink" : "btn-plain"} mt-8 w-full disabled:cursor-not-allowed disabled:opacity-50`}>
                Not on sale yet
              </button>
            )}
          </section>
        ))}
      </div>

      <InstallerNotes />
    </div>
  );
}

/** What to know before getting the installer, paid for or not. */
export function InstallerNotes() {
  return (
    <>
      <p className="mt-6 text-center text-[13px] text-muted-foreground">The model is not included. Use your ChatGPT plan, or a key and pay your provider for what you use.</p>
      <p className="mt-1.5 text-center text-[13px] text-muted-foreground">The installer is not signed yet: Windows and macOS warn before they open it.</p>
    </>
  );
}
