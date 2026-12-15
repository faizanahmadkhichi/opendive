"use client";

import { useActionState, useState } from "react";
import { Captcha } from "@/components/captcha";
import { signIn } from "./actions";

const field = "h-10 w-full rounded-lg bg-surface px-3 text-[15px] ring-1 ring-black/[0.12] placeholder:text-ink-quiet dark:ring-white/[0.14]";

/** Two steps in one place: the address, then the code mailed to it. The robot checkbox, where there is one, is on the first. */
function Steps({ captchaKey, restart }: { captchaKey: string; restart: () => void }) {
  const [state, action, pending] = useActionState(signIn, {});

  return (
    <form action={action} className="max-w-sm space-y-3">
      {state.sent ? (
        <>
          <p>
            We sent a code to <strong>{state.email}</strong>. It works for 10 minutes.
          </p>
          <input type="hidden" name="email" value={state.email} />
          <input name="code" aria-label="Code" placeholder="4-digit code" required autoFocus autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} className={`${field} tracking-[0.3em] tabular-nums placeholder:tracking-normal`} />
        </>
      ) : (
        <>
          <input name="email" type="email" aria-label="Email" placeholder="you@example.com" required autoFocus autoComplete="email" defaultValue={state.email} className={field} />
          {captchaKey && <Captcha siteKey={captchaKey} after={state} />}
        </>
      )}
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <div className="flex items-center gap-2.5">
        <button type="submit" disabled={pending} className="btn btn-ink">
          {state.sent ? "Sign in" : "Email me a code"}
        </button>
        {state.sent && (
          <button type="button" onClick={restart} className="btn btn-plain">
            Start again
          </button>
        )}
      </div>
    </form>
  );
}

/** Starting again is a new form: what the last one knew is dropped. */
export function SignInForm({ captchaKey }: { captchaKey: string }) {
  const [round, setRound] = useState(0);
  return <Steps key={round} captchaKey={captchaKey} restart={() => setRound(round + 1)} />;
}
