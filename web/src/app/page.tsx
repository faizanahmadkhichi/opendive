import type { Metadata } from "next";
import { ArrowDown, ArrowRight } from "lucide-react";
import { GithubMark } from "@/components/github-mark";
import { Demo } from "@/components/landing/demo";
import { Dive } from "@/components/landing/dive";
import { Faq } from "@/components/landing/faq";
import { PricingPlans } from "@/components/landing/pricing-plans";
import { Sheet, Title } from "@/components/landing/sheet";
import { Wordmark } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { REPO_URL } from "@/lib/site";

/** The one address search engines should list this page under. */
export const metadata: Metadata = { alternates: { canonical: "/" } };

const navLink ="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground";

/**
 * The whole site, for now: the app at work, what it costs, and the questions people ask.
 * Each part is a sheet on a grey ground, with few words.
 */
export default function HomePage() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="mx-auto flex max-w-[88rem] items-center gap-6 px-5 py-3.5 sm:px-7">
        <a href="#" aria-label="opendive home" className="rounded">
          <Wordmark />
        </a>
        <nav className="hidden items-center sm:flex">
          <a href="#demo" className={navLink}>
            Demo
          </a>
          <a href="#pricing" className={navLink}>
            Pricing
          </a>
          <a href="#faq" className={navLink}>
            FAQ
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="opendive on GitHub"
            title="GitHub"
            className="hidden size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:grid"
          >
            <GithubMark size={18} />
          </a>
          <ThemeToggle />
          <a href="#pricing" className="btn btn-ink h-8 px-3 text-[13px]">
            Get it <ArrowRight size={14} />
          </a>
        </div>
      </header>

      <main className="space-y-2 px-2 pb-2 sm:space-y-3 sm:px-3 sm:pb-3">
        {/* Hero */}
        <Sheet className="pt-14 pb-5 sm:pt-20 sm:pb-8">
          <div className="mx-auto max-w-4xl text-center">
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="pill">
              <span className="pill-tag">
                <span>
                  <span>Open source</span>
                  <span>Star it</span>
                </span>
              </span>
              <span>
                <span className="max-sm:hidden">An alternative</span>
                <span className="sm:hidden">Alternative</span> to OpenAI&apos;s Skydive
              </span>
              <ArrowRight size={13} className="pill-arrow max-sm:hidden" />
            </a>
            <h1 className="word-in mt-7 text-[2.75rem] leading-[1.02] font-normal tracking-[-0.055em] text-balance sm:text-6xl lg:text-[4.25rem]">
              Tell your computer what to do.
              <span className="block text-ink-quiet">
                Watch it <span className="halftone">happen</span>.
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-md text-[17px] leading-relaxed text-muted-foreground">Ask in plain words. It looks at your screen, clicks and types, and looks again until it is done.</p>
            <div className="mt-8 flex justify-center gap-2.5">
              <a href="#pricing" className="btn btn-ink">
                Get it
              </a>
              <a href="#demo" className="btn btn-plain">
                Try it here <ArrowDown size={14} />
              </a>
            </div>
            <p className="mt-4 text-[13px] text-muted-foreground">
              <span className="aurora">Any model</span>. <span className="aurora [animation-delay:-3s]">Dry-run first</span>. <span className="aurora [animation-delay:-6s]">Open source</span>.
            </p>
          </div>

          {/* The app, mounted on the ground */}
          <div id="demo" className="mt-12 scroll-mt-6 rounded-[22px] bg-ground p-2 ring-1 ring-black/[0.04] sm:mt-16 sm:p-3 dark:ring-white/[0.05]">
            <Demo />
          </div>
          <p className="mt-4 text-center text-[13px] text-muted-foreground">This one drives a pretend screen. The app drives yours.</p>
        </Sheet>

        <Sheet id="pricing">
          <div className="text-center">
            <Title first="Skip the build." second="Pay yearly, or once." />
          </div>
          <div className="mt-10">
            <PricingPlans />
          </div>
        </Sheet>

        <Sheet id="faq">
          <Faq />
        </Sheet>

        <Sheet>
          <div className="text-center">
            <Title first="Ask for it." second="Watch it happen." />
            <div className="mt-8 flex justify-center gap-2.5">
              <a href="#pricing" className="btn btn-ink">
                Get it
              </a>
              <a href="#demo" className="btn btn-plain">
                Try the demo
              </a>
            </div>
          </div>
        </Sheet>

        {/* The name, played out. The sheet clips what goes past its round corners. */}
        <Sheet wide className="overflow-hidden pt-6">
          <Dive />
        </Sheet>
      </main>

      <SiteFooter />
    </div>
  );
}
