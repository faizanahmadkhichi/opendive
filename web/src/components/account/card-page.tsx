import { Sheet, Title } from "@/components/landing/sheet";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

/** A page with one small thing to do on it: a title, and a narrow column under it. */
export function CardPage({ first, second, children }: { first: string; second: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex flex-1 flex-col px-2 pb-2 sm:px-3 sm:pb-3">
        <Sheet className="w-full flex-1 py-14 sm:py-20">
          <Title first={first} second={second} />
          <div className="mx-auto mt-10 max-w-sm">{children}</div>
        </Sheet>
      </main>
      <SiteFooter />
    </div>
  );
}
