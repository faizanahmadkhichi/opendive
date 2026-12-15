import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyDetails, TextPage } from "@/components/text-page";
import { COMPANY } from "@/lib/company";
import { COMPANY_PAGES, companyPageMetadata } from "@/lib/company-pages";
import { INSTALLER_PRICE } from "@/lib/pricing";
import { REPO_URL } from "@/lib/site";

export const metadata = companyPageMetadata(COMPANY_PAGES.terms);

export default function TermsPage() {
  if (!COMPANY) notFound();
  return (
    <TextPage title={COMPANY_PAGES.terms.title} intro="The agreement between you and us." updated="December 15, 2026">
      <p>These terms are between you and {COMPANY.name}. They cover this website and the opendive installer we sell.</p>

      <h2>The source code</h2>
      <p>
        The code is free under the{" "}
        <a href={`${REPO_URL}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer">
          GPL-3.0
        </a>
        , and you can build the app from it without paying. Nothing here takes away a right that license gives you. The name opendive and its logo are not part of it.
      </p>

      <h2>The installer</h2>
      <p>You pay for the installer and for each new version of it. It is not signed yet, so Windows and macOS warn before they open it.</p>
      <ul>
        <li>
          <strong>Yearly:</strong> ${INSTALLER_PRICE.yearly} a year. It renews each year until you cancel. After that you get no new versions, and the app you installed keeps working.
        </li>
        <li>
          <strong>Lifetime:</strong> ${INSTALLER_PRICE.lifetime} once, with every new version.
        </li>
      </ul>
      <p>
        Payments are taken by Dodo Payments, which sells the installer to you on our behalf. You download it from your account on this website, so keep its password to yourself. A new price never applies to what you have already paid for. For money back and cancelling, see the <Link href={COMPANY_PAGES.refunds.path}>refund policy</Link>.
      </p>

      <h2>The model is not included</h2>
      <p>You bring your own key from a model provider, and pay that provider for what you use. Its terms apply to that part.</p>

      <h2>It uses your real mouse and keyboard</h2>
      <p>A model decides what to click and type, and it can be wrong. It may click the wrong thing, send something or delete something.</p>
      <ul>
        <li>Try it in dry-run first, where it only shows where it would act.</li>
        <li>Watch it while it works. Esc stops it from any program.</li>
        <li>Do not use it where a mistake could hurt someone or cost more than you can lose.</li>
      </ul>
      <p>You decide what to ask for, and you are responsible for what it does on your computer.</p>

      <h2>Fair use</h2>
      <p>Do not use opendive to break the law, to deceive or harass people, or to get into computers or accounts that are not yours.</p>

      <h2>Liability</h2>
      <p>The website and the app come as they are, without a promise that they never fail. As far as the law allows, we are not liable for indirect losses, such as lost data or profit, and what we owe you in total is limited to what you paid us in the 12 months before.</p>

      <h2>Law</h2>
      <p>These terms follow the law of {COMPANY.country}. They do not limit rights that the law where you live gives you as a buyer.</p>

      <h2>Changes</h2>
      <p>When the terms change, we change this page and its date. A change counts from that date on.</p>

      <h2>Contact</h2>
      <CompanyDetails company={COMPANY} />
    </TextPage>
  );
}
