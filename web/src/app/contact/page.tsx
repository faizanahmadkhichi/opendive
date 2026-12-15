import { notFound } from "next/navigation";
import { CompanyDetails, Mail, TextPage } from "@/components/text-page";
import { COMPANY } from "@/lib/company";
import { COMPANY_PAGES, companyPageMetadata } from "@/lib/company-pages";
import { REPO_URL } from "@/lib/site";

export const metadata = companyPageMetadata(COMPANY_PAGES.contact);

export default function ContactPage() {
  if (!COMPANY) notFound();
  return (
    <TextPage title={COMPANY_PAGES.contact.title} intro="One address for everything.">
      <h2>Write to us</h2>
      <p>
        <Mail to={COMPANY} />
      </p>
      <ul>
        <li>
          <strong>Something does not work:</strong> say what you asked for, what happened, and whether you use Windows or macOS.
        </li>
        <li>
          <strong>A security problem:</strong> say how to make it happen. Please tell us before anyone else.
        </li>
        <li>
          <strong>Your data:</strong> say what you want to see, correct or delete.
        </li>
      </ul>
      <p>Never send a password, an API key or a card number.</p>
      <p>
        You can also report a bug or suggest something on{" "}
        <a href={`${REPO_URL}/issues`} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        , where everyone can read it.
      </p>

      <h2>Who we are</h2>
      <CompanyDetails company={COMPANY} />
    </TextPage>
  );
}
