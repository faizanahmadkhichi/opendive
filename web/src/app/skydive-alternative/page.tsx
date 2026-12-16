import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { CostCompare } from "@/components/landing/cost-compare";
import { Sheet, Title } from "@/components/landing/sheet";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { companyPageMetadata } from "@/lib/company-pages";
import { FREE_FOR_NOW, INSTALLER_PRICE } from "@/lib/pricing";
import { REPO_URL } from "@/lib/site";
import { CHECKED, LOOKS_A_MINUTE, MODELS, PRICES_URL, RUN_TOKENS, SKYDIVE_URL, tokensCost, USUAL_MODEL } from "@/lib/skydive";
import modelPicture from "./model.png";
import workingPicture from "./working.png";

export const metadata = companyPageMetadata({
  path: "/skydive-alternative",
  label: "Skydive alternative",
  title: "An open-source alternative to OpenAI's Skydive",
  description: "No $100 plan: use the ChatGPT plan you have, your own key, or a model on your own computer. How opendive and Skydive compare, and when to pick Skydive.",
});

const ROWS: { what: string; opendive: string; skydive: string }[] = [
  { what: "Runs on", opendive: "Windows and macOS", skydive: "Mac. Windows is “soon”" },
  { what: "To get it", opendive: FREE_FOR_NOW ? "Free, as an installer or from source" : `Free from source, or $${INSTALLER_PRICE.yearly} a year, or $${INSTALLER_PRICE.lifetime} once`, skydive: "ChatGPT Pro, from $100 a month, or Business Premium" },
  { what: "Model use", opendive: "Your ChatGPT plan, your provider's price, or free on your own computer", skydive: "Inside the plan, shared with Work and Codex" },
  { what: "Model", opendive: "Any that can read a picture", skydive: "OpenAI's, with no choice of model" },
  { what: "Weekly limit", opendive: "None of ours. Your plan or provider may have one", skydive: "Up to 5 hours on Pro 100, 10 on Pro 200" },
  { what: "Quiet, with the microphone on", opendive: "Not sent, so not charged", skydive: "Counts against your allowance" },
  { what: "Pro in the EEA, UK and Switzerland", opendive: "No plan needed", skydive: "Not yet" },
  { what: "Source code", opendive: "Open, GPL-3.0", skydive: "Not published" },
  { what: "Speed", opendive: "As fast as your model. Not measured yet", skydive: "Built for speed: OpenAI says about 2 minutes a task" },
];

/** What one run costs: "$0.11", and under a cent "0.6¢". */
const small = (amount: number) => (amount < 0.01 ? `${(amount * 100).toFixed(1)}¢` : `$${amount.toFixed(2)}`);

/** opendive beside Skydive: what a run costs, what a month costs, and where each is the better pick. */
export default function SkydiveAlternativePage() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      <SiteHeader />

      <main className="space-y-2 px-2 pb-2 sm:space-y-3 sm:px-3 sm:pb-3">
        <Sheet className="pt-14 pb-5 sm:pt-20 sm:pb-8">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="word-in text-[2.75rem] leading-[1.02] font-normal tracking-[-0.055em] text-balance sm:text-6xl lg:text-[4.25rem]">
              A Skydive alternative.
              <span className="block text-ink-quiet">
                Without the <span className="halftone">$100 plan</span>.
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-md text-[17px] leading-relaxed text-muted-foreground">Use the ChatGPT plan you have, your own key, or a model on your computer. Open source, for Windows and macOS.</p>
            <div className="mt-8 flex justify-center gap-2.5">
              <Link href="/#download" className="btn btn-ink">
                Get it
              </Link>
              <a href="#cost" className="btn btn-plain">
                Compare the cost
              </a>
            </div>
          </div>
          <div className="mt-12 rounded-[22px] bg-ground p-2 ring-1 ring-black/[0.04] sm:mt-16 sm:p-3 dark:ring-white/[0.05]">
            <Image src={workingPicture} alt="opendive turning on Dark mode in a Settings window. Its own window lists each click and says what the goal has cost so far." preload sizes="(min-width: 1152px) 1088px, 100vw" className="w-full rounded-[16px]" />
          </div>
          <p className="mt-4 text-center text-[13px] text-muted-foreground">The app&apos;s own window, over a made-up Settings window. The price in it is made up too.</p>
        </Sheet>

        <Sheet>
          <Title first={`One real run: ${RUN_TOKENS.toLocaleString("en-US")} tokens.`} second="Cents, not a subscription." />
          <dl className="mx-auto mt-10 grid max-w-3xl gap-3 sm:grid-cols-3">
            {MODELS.map((model) => (
              <div key={model.name} className="lit flex flex-col-reverse rounded-[20px] bg-surface p-6 ring-1 ring-black/[0.07] dark:ring-white/[0.08]">
                <dt className="mt-2 font-mono text-[12px] text-muted-foreground">{model.name}</dt>
                <dd className="text-4xl tracking-[-0.045em] tabular-nums">{small(tokensCost(model, RUN_TOKENS))}</dd>
              </div>
            ))}
          </dl>
          <p className="mx-auto mt-5 max-w-xl text-center text-[13px] text-muted-foreground">
            The app counted the tokens in one of our own runs. The prices are our estimate of what that many cost on each model. Smaller models may need more tries.
          </p>
        </Sheet>

        <Sheet id="cost">
          <Title first="Use it a little?" second="Pay a little." />
          <CostCompare />
          <p className="mx-auto mt-5 max-w-2xl text-center text-[13px] text-muted-foreground">
            An estimate for work without a break, with an API key: {LOOKS_A_MINUTE} looks a minute, at <Out href={PRICES_URL}>OpenAI&apos;s prices</Out>. Voice adds a little{FREE_FOR_NOW ? "" : ", and the installer is extra"}. The ChatGPT plan is the US price and includes the rest of ChatGPT. With a key the app starts on {USUAL_MODEL.name}; you can switch to {MODELS[0].name} in its settings.
          </p>
        </Sheet>

        <Sheet>
          <Title first="Your model." second="Your bill, in view." />
          <div className="mx-auto mt-10 grid max-w-4xl items-center gap-8 md:grid-cols-2 md:gap-12">
            <Shot src={modelPicture} alt="The settings of the app: OpenRouter, OpenAI, ChatGPT, Ollama or a server, with ChatGPT chosen, no key needed, and the shortcut that shows opendive." />
            <dl className="space-y-7">
              <Point name="Swap the model">Your ChatGPT subscription with no key, or OpenRouter or OpenAI with yours. Any model that can read a picture.</Point>
              <Point name="Or run your own">Choose Ollama, or give the address of a server that speaks the same chat API.</Point>
              <Point name="See what it costs">With a key, each goal shows its cost: dollars with OpenRouter, tokens with OpenAI.</Point>
              <Point name="Read the code">What it sends, and where, is there to check.</Point>
            </dl>
          </div>
        </Sheet>

        <Sheet id="compare">
          <Title first="Side by side." second="Skydive's wins too." />
          <div className="mx-auto mt-10 max-w-4xl">
            <table className="w-full table-fixed border-y text-left text-[13px] break-words sm:text-sm">
              <thead>
                <tr className="border-b">
                  <td className="w-[26%]" />
                  <th scope="col" className="w-[37%] py-4 pl-3 font-medium">
                    opendive
                  </th>
                  <th scope="col" className="py-4 pl-3 font-medium">
                    Skydive
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {ROWS.map(({ what, opendive, skydive }) => (
                  <tr key={what} className="align-top">
                    <th scope="row" className="py-4 font-normal text-muted-foreground">
                      {what}
                    </th>
                    <td className="py-4 pl-3">{opendive}</td>
                    <td className="py-4 pl-3 text-muted-foreground">{skydive}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-2">
            <Pick name="Pick opendive if">you are on Windows, use it now and then, or want to choose the model and read the code.</Pick>
            <Pick name="Pick Skydive if">you have a Mac and a Pro plan already, use it for hours a week, or need the speed.</Pick>
          </div>
          <p className="mt-6 text-center text-[13px] text-muted-foreground">
            Skydive as <Out href={SKYDIVE_URL}>OpenAI</Out> and the press described it on {CHECKED}. opendive is not connected to OpenAI.
          </p>
        </Sheet>

        <Sheet>
          <div className="text-center">
            <Title first="No $100 plan." second="Just ask." />
            <div className="mt-8 flex justify-center gap-2.5">
              <Link href="/#download" className="btn btn-ink">
                Get it
              </Link>
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="btn btn-plain">
                Read the code
              </a>
            </div>
          </div>
        </Sheet>
      </main>

      <SiteFooter />
    </div>
  );
}

function Shot({ src, alt }: { src: StaticImageData; alt: string }) {
  return <Image src={src} alt={alt} sizes="(min-width: 768px) 420px, 100vw" className="w-full rounded-[20px] ring-1 ring-black/[0.07] dark:ring-white/[0.08]" />;
}

function Point({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[15px] font-medium">{name}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{children}</dd>
    </div>
  );
}

function Pick({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <section className="lit rounded-[20px] bg-surface p-6 ring-1 ring-black/[0.07] dark:ring-white/[0.08]">
      <h3 className="text-[15px] font-medium">{name}</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{children}</p>
    </section>
  );
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
      {children}
    </a>
  );
}
