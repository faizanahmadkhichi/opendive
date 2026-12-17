/**
 * How many people have bought a coffee so far: SUPPORTERS in web/.env.example, changed by hand when
 * someone does. Zero when it is empty or not a whole number, and then the site names no number.
 */
export function supporters(): number {
  const written = process.env.SUPPORTERS?.trim() ?? "";
  return /^\d+$/.test(written) ? Number(written) : 0;
}
