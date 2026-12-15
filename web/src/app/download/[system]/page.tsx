import type { Metadata } from "next";
import { Download } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { Captcha } from "@/components/captcha";
import { OpeningSteps } from "@/components/opening-steps";
import { TextPage } from "@/components/text-page";
import { captchaSiteKey } from "@/lib/captcha";
import { isSystem, SYSTEMS } from "@/lib/installers";
import { installers, turnedAway } from "@/lib/plan";

export const metadata: Metadata = { title: "Download", robots: { index: false } };

/** The robot checkbox, where there is one, then the installer (file/route.ts). */
export default async function DownloadPage({ params, searchParams }: { params: Promise<{ system: string }>; searchParams: Promise<{ again?: string }> }) {
  const { system } = await params;
  if (!isSystem(system)) notFound();
  const elsewhere = await turnedAway();
  if (elsewhere) redirect(elsewhere);

  const installer = (await installers())[system];
  if (!installer) notFound();
  const captchaKey = captchaSiteKey();
  const { again } = await searchParams;

  return (
    <TextPage title={`Download for ${SYSTEMS[system].name}`} intro={`Version ${installer.version}`}>
      {/* A plain form: the browser saves what it answers, and stays on this page. */}
      <form method="post" action={`/download/${system}/file`} className="space-y-3">
        {captchaKey && <Captcha siteKey={captchaKey} after={again} />}
        {again && (
          <p role="alert" className="text-sm text-danger">
            The robot check did not pass. Tick the box and try again.
          </p>
        )}
        <button type="submit" className="btn btn-ink">
          <Download size={14} /> Download
        </button>
      </form>
      <OpeningSteps />
    </TextPage>
  );
}
