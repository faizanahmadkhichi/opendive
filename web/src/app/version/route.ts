import { installersIn, type System } from "@/lib/installers";
import { installersDir } from "@/lib/plan";

// The folder is read on each request: a new installer is copied in while the site runs.
export const dynamic = "force-dynamic";

/**
 * The newest version there is for each system, such as `{"windows":"0.2.0","macos":"0.2.0"}`. The app
 * asks when it starts, to say when a newer one is out (crates/model/src/update.rs). Anyone may ask:
 * it is a number, not the installer.
 */
export function GET() {
  const installers = installersIn(installersDir());
  const versions = Object.fromEntries((Object.keys(installers) as System[]).map((system) => [system, installers[system]!.version]));
  return Response.json(versions, { headers: { "Cache-Control": "public, max-age=300" } });
}
