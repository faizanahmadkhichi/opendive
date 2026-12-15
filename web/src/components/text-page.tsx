import { Sheet } from "@/components/landing/sheet";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import type { Company } from "@/lib/company";

/** A page of text: one sheet, with its words in a narrow column. Legal pages show when they last changed. */
export function TextPage({ title, intro, updated, children }: { title: string; intro: string; updated?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 px-2 pb-2 sm:px-3 sm:pb-3">
        <Sheet className="py-14 sm:py-20">
          <div className="mx-auto max-w-2xl">
            <h1 className="text-[2.25rem] leading-[1.05] font-normal tracking-[-0.045em] text-balance sm:text-5xl">{title}</h1>
            <p className="mt-5 text-[17px] leading-relaxed text-muted-foreground">{intro}</p>
            {updated && <p className="mt-3 text-[13px] text-muted-foreground">Last updated {updated}</p>}
            <div className="text-page mt-10">{children}</div>
          </div>
        </Sheet>
      </main>
      <SiteFooter />
    </div>
  );
}

export function Mail({ to }: { to: Company }) {
  return <a href={`mailto:${to.email}`}>{to.email}</a>;
}

/** The company's name, address and email. */
export function CompanyDetails({ company }: { company: Company }) {
  return (
    <p>
      <strong>{company.name}</strong>
      <br />
      {company.address}
      <br />
      <Mail to={company} />
    </p>
  );
}
