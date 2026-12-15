import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { AccountLink } from "@/components/account-link";
import { GithubMark } from "@/components/github-mark";
import { Wordmark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { REPO_URL } from "@/lib/site";

const navLink = "rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground";

/** Over every page. Its links go to parts of the home page, and to the visitor's account. */
export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-[88rem] items-center gap-6 px-5 py-3.5 sm:px-7">
      <Link href="/" aria-label="opendive home" className="rounded">
        <Wordmark />
      </Link>
      <nav className="hidden items-center sm:flex">
        <Link href="/#demo" className={navLink}>
          Demo
        </Link>
        <Link href="/#pricing" className={navLink}>
          Pricing
        </Link>
        <Link href="/#faq" className={navLink}>
          FAQ
        </Link>
        {/* Signed out, it leads to signing in. */}
        <Link href="/account" prefetch={false} className={navLink}>
          Account
        </Link>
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
        <AccountLink className={navLink} />
        <Link href="/#pricing" className="btn btn-ink h-8 px-3 text-[13px]">
          Get it <ArrowRight size={14} />
        </Link>
      </div>
    </header>
  );
}
