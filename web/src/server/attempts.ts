/**
 * Slows down guessing a password: after a few wrong ones for an address, sign-in for it waits. Kept in
 * memory only, so it starts empty when the server does.
 */

export const WRONG_ALLOWED = 5;
export const WAIT_MS = 15 * 60 * 1000;

export function attempts() {
  const wrong = new Map<string, { count: number; since: number }>();

  return {
    /** Whether a sign-in for `email` may be tried now. */
    allowed(email: string, now: number): boolean {
      const entry = wrong.get(email);
      if (entry && now - entry.since >= WAIT_MS) wrong.delete(email);
      return (wrong.get(email)?.count ?? 0) < WRONG_ALLOWED;
    },
    failed(email: string, now: number): void {
      const entry = wrong.get(email);
      wrong.set(email, { count: (entry?.count ?? 0) + 1, since: entry?.since ?? now });
    },
    succeeded(email: string): void {
      wrong.delete(email);
    },
  };
}
