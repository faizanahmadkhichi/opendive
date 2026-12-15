import { notFound } from "next/navigation";
import { checkCaptcha } from "@/lib/captcha";
import { db } from "@/lib/db";
import { gathered, recordDownload } from "@/lib/downloads";
import { isSystem, type Installer, type System } from "@/lib/installers";
import { tellSlack } from "@/lib/notify";
import { installers, openInstaller, turnedAway } from "@/lib/plan";

const tellSoon = gathered(db, tellSlack);

/** A download is never spoiled by the counting of it. */
function count(system: System, installer: Installer) {
  try {
    recordDownload(db(), system, installer.version, Date.now());
    tellSoon();
  } catch (error) {
    console.error("A download was not counted:", error);
  }
}

/** A 303, so the browser opens the page with a GET and does not send the form there. */
const goTo = (path: string) => new Response(null, { status: 303, headers: { Location: path } });

/**
 * The newest installer for Windows or macOS, for a visitor who ticked the robot checkbox on the page
 * before this. Only a POST gets it, so no link or crawler can fetch the file again and again.
 * The file's name is never taken from the address, so nothing else on the server can be asked for.
 */
export async function POST(request: Request, { params }: { params: Promise<{ system: string }> }) {
  const { system } = await params;
  if (!isSystem(system)) notFound();

  const elsewhere = await turnedAway();
  if (elsewhere) return goTo(elsewhere);

  // Google's checkbox puts its token in the form under this name. Anything that is not a form has none.
  const form = await request.formData().catch(() => new FormData());
  if (await checkCaptcha(String(form.get("g-recaptcha-response") ?? ""))) return goTo(`/download/${system}?again=1`);

  const installer = (await installers())[system];
  if (!installer) notFound();
  const { body, size } = await openInstaller(installer.file);
  // Counted when the last of it has been passed on, so a download given up halfway is not.
  const counted = body.pipeThrough(new TransformStream({ flush: () => count(system, installer) }));

  return new Response(counted, {
    headers: {
      "Content-Type": "application/octet-stream",
      ...(size && { "Content-Length": size }),
      "Content-Disposition": `attachment; filename="${installer.file.replace(/[^\w.\- ]/g, "_")}"`,
      // When it is sold, it is for this account only: nothing between here and the browser may keep a copy.
      "Cache-Control": "private, no-store",
    },
  });
}
