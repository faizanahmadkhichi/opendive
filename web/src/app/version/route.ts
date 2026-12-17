import type { System } from "@/lib/installers";
import { installers } from "@/lib/installer-store";

// Answered on each request: a new installer arrives while the site runs.
export const dynamic = "force-dynamic";

/**
 * The newest version there is for each system, such as `{"windows":"0.2.0","macos":"0.2.0"}`. The app
 * asks when it starts, to say when a newer one is out (crates/model/src/update.rs). Anyone may ask:
 * it is a number, not the installer.
 */
export async function GET() {
  const found = await installers();
  const versions = Object.fromEntries((Object.keys(found) as System[]).map((system) => [system, found[system]!.version]));
  return Response.json(versions, { headers: { "Cache-Control": "public, max-age=300" } });
}
