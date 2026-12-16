import { notFound } from "next/navigation";
import { CompanyDetails, Mail, TextPage } from "@/components/text-page";
import { COMPANY } from "@/lib/company";
import { COMPANY_PAGES, companyPageMetadata } from "@/lib/company-pages";

export const metadata = companyPageMetadata(COMPANY_PAGES.privacy);

/** What this says must match what the app and the site do (src/instrumentation-client.ts, src/lib/auth.ts, the chat in src/app/layout.tsx). */
export default function PrivacyPage() {
  if (!COMPANY) notFound();
  return (
    <TextPage title={COMPANY_PAGES.privacy.title} intro="The app sends us nothing about you. This website records visits, and keeps your email address if you make an account." updated="December 16, 2026">
      <h2>The app</h2>
      <p>The app has no accounts and no server of its own. What you ask for, your screen and your voice never come to us.</p>
      <p>They go to the model provider you chose, with your own key:</p>
      <ul>
        <li>
          <strong>Your screen.</strong> When you ask for something in plain words, each turn sends what you asked and a picture of your main display. Anything visible on it is in the picture, so close what you do not want to send.
        </li>
        <li>
          <strong>Your voice.</strong> While the microphone is on, what you say is sent to be written down. The quiet between is not sent.
        </li>
      </ul>
      <p>That provider&apos;s own terms and privacy policy say what it does with them. If you point the app at a model on your own computer, they go there instead.</p>
      <p>When the app starts, it asks this website which version is the newest, to tell you when one is out. Nothing is sent with the question: not who you are, and not which version you have. As with any request, the company that hosts this website receives your IP address.</p>

      <h2>This website</h2>
      <p>We may record visits with PostHog, a service that stores them for us, to see which pages are read and what is confusing:</p>
      <ul>
        <li>the pages you open, and the page you came from;</li>
        <li>a replay of the visit: what the page showed, and how you scrolled, moved and clicked;</li>
        <li>your browser, your device and your IP address.</li>
      </ul>
      <p>Anything typed into a field is masked, and we do not log clicks apart from the replay. Visits are never tied to an account, so they do not say who you are.</p>
      <p>PostHog sets no cookie. It keeps a random number in your browser&apos;s storage to tell one visitor from another, and the site keeps your choice of light or dark there. Clear the site&apos;s data in your browser to remove both.</p>
      <p>Turn on &quot;Do Not Track&quot; in your browser and PostHog records nothing.</p>
      <p>As with any website, the company that hosts this one also receives your IP address when you open a page.</p>

      <p>We count downloads: the system, the version and the time. Nothing about you is kept with them.</p>
      <p>Before a download or a sign-in code, we may ask Google&apos;s reCAPTCHA whether you are a robot. Google then receives your IP address and details of your browser, may set a cookie, and its own privacy policy covers them.</p>

      <h2>The chat</h2>
      <p>Where the site shows a chat button, the chat loads with each page. It tells our chat service the address and title of the page and the page you came from, and the service receives your IP address. It keeps a random token in your browser&apos;s storage, so a conversation is still there when you come back.</p>
      <p>What you write or attach there is stored, and answered by an AI model or by a person. The model&apos;s provider receives what it answers. A replay of your visit can show the conversation.</p>

      <h2>If you make an account</h2>
      <p>Signing in for the first time makes an account. We keep:</p>
      <ul>
        <li>your email address, and when the account was made;</li>
        <li>each sign-in code, in a form we cannot read back, with the IP address that asked for it. That is how we limit how many are sent. Those over an hour old are deleted when the next one is asked for.</li>
      </ul>
      <p>The code comes by email, so the mail service that delivers it receives your address and the code.</p>
      <p>We may be told of a new account in Slack, a messaging service, which then holds your address too.</p>
      <p>Signing in sets two cookies for 30 days: one keeps you signed in, and one lets the page show &quot;Account&quot; in place of &quot;Sign in&quot;. Signing out removes both.</p>

      <h2>If you buy the installer</h2>
      <p>Payments are taken by Dodo Payments, not by us. It asks for your name, email address, billing address and payment details, and its own privacy policy covers them.</p>
      <p>When you come back from paying, we ask it whether the payment was made, and are told your name, email address, country and what you bought, so your account gets its download and we can give money back. We never see your card number.</p>

      <h2>If you write to us</h2>
      <p>We keep your message and email address to answer you. We do not sell them, or anything else about you.</p>

      <h2>Your rights</h2>
      <p>
        You can ask to see, correct or delete what we have about you: <Mail to={COMPANY} />. Visits carry no name, so we may not be able to tell which were yours. You can also complain to the data protection authority where you live.
      </p>

      <h2>Changes</h2>
      <p>When something changes, we change this page and its date.</p>

      <h2>Who is responsible</h2>
      <CompanyDetails company={COMPANY} />
    </TextPage>
  );
}
