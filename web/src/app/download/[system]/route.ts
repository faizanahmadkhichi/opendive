import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { isSystem } from "@/lib/installers";
import { installers, openInstaller, standing } from "@/lib/plan";
import { FREE_FOR_NOW } from "@/lib/pricing";

/**
 * The newest installer for Windows or macOS, for an account that has paid, or for anyone
 * while it is free. The file's name is never taken from the address, so nothing else on the server can be asked for.
 */
export async function GET(_: Request, { params }: { params: Promise<{ system: string }> }) {
  const { system } = await params;
  if (!isSystem(system)) notFound();

  if (!FREE_FOR_NOW) {
    const user = await currentUser();
    if (!user) redirect("/sign-in");
    if (!(await standing(user.id)).paid) redirect("/account");
  }

  const installer = (await installers())[system];
  if (!installer) notFound();
  const { body, size } = await openInstaller(installer.file);

  return new Response(body, {
    headers: {
      "Content-Type": "application/octet-stream",
      ...(size && { "Content-Length": size }),
      "Content-Disposition": `attachment; filename="${installer.file.replace(/[^\w.\- ]/g, "_")}"`,
      // When it is sold, it is for this account only: nothing between here and the browser may keep a copy.
      "Cache-Control": "private, no-store",
    },
  });
}
