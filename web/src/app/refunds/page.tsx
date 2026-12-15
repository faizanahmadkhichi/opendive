import { notFound } from "next/navigation";
import { CompanyDetails, Mail, TextPage } from "@/components/text-page";
import { COMPANY } from "@/lib/company";
import { COMPANY_PAGES, companyPageMetadata } from "@/lib/company-pages";
import { REFUND_DAYS } from "@/lib/pricing";

export const metadata = companyPageMetadata(COMPANY_PAGES.refunds);

export default function RefundsPage() {
  if (!COMPANY) notFound();
  return (
    <TextPage title={COMPANY_PAGES.refunds.title} intro={`Your money back within ${REFUND_DAYS} days, for any reason.`} updated="December 15, 2026">
      <p>The installer is not on sale yet. This is what will apply when it is.</p>

      <h2>Refunds</h2>
      <p>Ask within {REFUND_DAYS} days of paying and you get all of it back. You do not have to say why. This goes for the yearly plan, each time it renews, and for the lifetime plan.</p>
      <p>
        Write to <Mail to={COMPANY} /> from the email address you paid with. The money goes back to the way you paid, and your bank may take a few days to show it.
      </p>
      <p>After {REFUND_DAYS} days a payment is not refunded, unless the law where you live gives you longer.</p>

      <h2>Cancelling the yearly plan</h2>
      <p>
        You can cancel at any time: write to <Mail to={COMPANY} />. The plan does not renew, and updates go on until the end of the year you paid for. After that the app you installed keeps working, without updates.
      </p>
      <p>The lifetime plan is one payment, so there is nothing to cancel.</p>

      <h2>Your model provider</h2>
      <p>What you pay your model provider is between you and them. We cannot refund it.</p>

      <h2>Contact</h2>
      <CompanyDetails company={COMPANY} />
    </TextPage>
  );
}
