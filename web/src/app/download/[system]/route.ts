import { createReadStream, statSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { notFound, redirect } from "next/navigation";
import { installersIn, isSystem } from "@/server/installers";
import { currentAccount } from "@/server/session";
import { installersDir, standing } from "@/server/settings";

/**
 * The newest installer for Windows or macOS, for an account that has paid. The file's name is never
 * taken from the address, so nothing else on the server can be asked for.
 */
export async function GET(_: Request, { params }: RouteContext<"/download/[system]">) {
  const { system } = await params;
  if (!isSystem(system)) notFound();

  const account = await currentAccount();
  if (!account) redirect("/sign-in");
  if (!(await standing(account.id)).paid) redirect("/account");

  const installer = installersIn(installersDir())[system];
  if (!installer) notFound();
  const path = join(installersDir(), installer.file);

  return new Response(Readable.toWeb(createReadStream(path)) as ReadableStream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(statSync(path).size),
      "Content-Disposition": `attachment; filename="${installer.file.replace(/[^\w.\- ]/g, "_")}"`,
      // It is for this account only: nothing between here and the browser may keep a copy.
      "Cache-Control": "private, no-store",
    },
  });
}
