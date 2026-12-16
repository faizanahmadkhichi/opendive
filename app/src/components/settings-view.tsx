import { ArrowLeft, ChevronDown } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { ShortcutSetting } from "@/components/shortcut-setting";
import { Button, Choice } from "@/components/ui";
import { type CodexState, type Desktop, messageOf, type ProviderName, type Settings } from "@/lib/desktop";
import { isListed, type KeyProvider, MODELS } from "@/lib/models";
import { spentText } from "@/lib/spent";

const PROVIDERS: { value: ProviderName; label: string }[] = [
  { value: "openrouter", label: "OpenRouter" },
  { value: "openai", label: "OpenAI" },
  { value: "chatgpt", label: "ChatGPT" },
];

/** Where each provider gives out its keys. */
const KEYS_FROM: Record<KeyProvider, string> = {
  openrouter: "openrouter.ai/keys",
  openai: "platform.openai.com/api-keys",
};

/** The choice in the list that lets a model be written by hand. No model has this name. */
const CUSTOM = "custom";

/** Whether a model has to be written by hand. The models of a ChatGPT subscription are only picked. */
const byHand = (provider: ProviderName, model: string) => provider !== "chatgpt" && !isListed(provider, model);

const field =
  "block h-9 w-full rounded-[9px] bg-muted px-3 text-[13px] outline-none select-text shadow-[inset_0_0_0_0.5px_var(--border)] transition-shadow placeholder:text-ink-quiet focus:shadow-[inset_0_0_0_0.5px_var(--border),0_0_0_3px_color-mix(in_oklch,var(--ring)_26%,transparent)]";

/**
 * Which model to ask, and the key for it: the provider, its key and, for those who want another
 * than the usual one, the model. The key is saved on this computer and never shown again. A ChatGPT
 * subscription has no key: in its place is whether Codex, which it is used through, is ready.
 */
export function SettingsView({ desktop, onDone }: { desktop: Desktop; /** Back to the panel. `changed`: something was saved or forgotten. */ onDone: (changed: boolean) => void }) {
  const [saved, setSaved] = useState<Settings | null>(null);
  const [provider, setProvider] = useState<ProviderName>("openrouter");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [custom, setCustom] = useState(false);
  // What Codex says of itself. Nothing while it is asked.
  const [codex, setCodex] = useState<CodexState | null>(null);
  const [checks, setChecks] = useState(0);
  const [spent, setSpent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const keyId = useId();
  const modelId = useId();

  useEffect(() => {
    let current = true;
    desktop.settings().then(
      (settings) => {
        if (!current || !settings) return;
        setSaved(settings);
        setProvider(settings.provider);
        setModel(settings.model);
        setCustom(byHand(settings.provider, settings.model));
      },
      // With nothing to show, the form starts empty.
      () => {},
    );
    desktop.spent().then(
      (total) => current && setSpent(spentText(total)),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [desktop]);

  // Codex is asked when its provider is shown, and again when the person has done what it needed.
  const subscription = provider === "chatgpt";
  useEffect(() => {
    if (!subscription) return;
    let current = true;
    desktop.codexState().then(
      (state) => current && setCodex(state),
      (failure: unknown) => current && setCodex({ state: "failed", message: messageOf(failure) }),
    );
    return () => {
      current = false;
    };
  }, [desktop, subscription, checks]);

  function checkAgain() {
    setCodex(null);
    setChecks((checks) => checks + 1);
  }

  const offered = codex?.state === "ready" ? codex.models : [];
  // The usual model is the first. One the plan no longer offers gives way to it.
  const chosen = offered.slice(1).some((each) => each.value === model) ? model : "";

  // A key saved for this provider stays as it is unless another is written.
  const kept = saved?.provider === provider;
  const ready = !busy && (subscription ? offered.length > 0 : Boolean(key.trim() || kept) && (!custom || Boolean(model.trim())));

  // Providers name their models differently, so a model chosen for one is not carried to the other.
  function changeProvider(next: ProviderName) {
    if (next === provider) return;
    const named = saved?.provider === next ? saved.model : "";
    setProvider(next);
    setModel(named);
    setCustom(byHand(next, named));
  }

  function changeModel(next: string) {
    setCustom(next === CUSTOM);
    setModel(next === CUSTOM ? "" : next);
  }

  async function finish(work: Promise<void>) {
    setBusy(true);
    try {
      await work;
      onDone(true);
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  return (
    <section aria-label="Model settings" className="arrive min-h-0 flex-1 overflow-y-auto px-3 pb-3">
      <div className="flex items-center gap-1 pb-2">
        <button
          type="button"
          aria-label="Back"
          title="Back"
          onClick={() => onDone(false)}
          className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft size={15} />
        </button>
        <h1 className="text-[14px] font-semibold tracking-tight">Settings</h1>
      </div>
      <form
        className="space-y-4 rounded-2xl bg-surface p-4 shadow-float"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) void finish(desktop.saveSettings(subscription ? { provider, key: "", model: chosen } : { provider, key, model }));
        }}
      >
        <Choice label="Provider" options={PROVIDERS} value={provider} disabled={busy} onChange={changeProvider} />
        {subscription ? (
          <Codex state={codex} onCheck={checkAgain} />
        ) : (
          <div>
            <label htmlFor={keyId} className="mb-1.5 block px-0.5 text-[12px] font-medium">
              Key
            </label>
            <input
              id={keyId}
              type="password"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder={kept ? (saved.keyEnd ? `Saved, ends in ${saved.keyEnd}` : "Saved") : "Paste your key"}
              autoComplete="off"
              spellCheck={false}
              className={field}
            />
            <p className="mt-1.5 px-0.5 text-[11.5px] text-muted-foreground select-text">From {KEYS_FROM[provider]}</p>
          </div>
        )}
        {(!subscription || offered.length > 0) && (
          <div>
            <label htmlFor={modelId} className="mb-1.5 block px-0.5 text-[12px] font-medium">
              Model
            </label>
            <div className="relative">
              <select id={modelId} value={subscription ? chosen : custom ? CUSTOM : model} disabled={busy} onChange={(event) => changeModel(event.target.value)} className={`${field} appearance-none pr-8`}>
                {!subscription && <option value={CUSTOM}>Custom</option>}
                {(subscription ? offered.map((each, index) => (index === 0 ? { value: "", label: `${each.label} (the usual one)` } : each)) : MODELS[provider]).map((each) => (
                  <option key={each.value} value={each.value}>
                    {each.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground" />
            </div>
            {custom && (
              <>
                <input
                  aria-label="Model name"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                  placeholder={provider === "openrouter" ? "maker/model-name" : "model-name"}
                  autoComplete="off"
                  spellCheck={false}
                  className={`${field} mt-2 font-mono text-[12px]`}
                />
                <p className="mt-1.5 px-0.5 text-[11.5px] text-muted-foreground">Any model that can read a picture.</p>
              </>
            )}
          </div>
        )}
        <div className="flex items-center gap-2 pt-1">
          <Button type="submit" variant="ink" disabled={!ready}>
            Save
          </Button>
          {saved && (
            <Button disabled={busy} onClick={() => void finish(desktop.forgetSettings())}>
              Forget
            </Button>
          )}
        </div>
      </form>
      <p id="settings-note" role={error ? "alert" : undefined} className={`mt-2.5 px-2 text-[12px] leading-snug select-text ${error ? "text-danger" : "text-muted-foreground"}`}>
        {error ||
          (subscription
            ? "Goals and pictures of your screen go to OpenAI through Codex, and count toward what your plan allows. What you say is written down on this computer."
            : "The key is kept on this computer and sent only to the provider.")}
      </p>
      {/* What was spent was spent on keys. A subscription adds nothing to it. */}
      {spent && !subscription && <p className="mt-1 px-2 text-[12px] leading-snug text-muted-foreground tabular-nums select-text">Spent through opendive on this computer: {spent}.</p>}
      <ShortcutSetting desktop={desktop} />
    </section>
  );
}

/** Whether Codex is ready to be asked and, when it is not, what to do about it. */
function Codex({ state, onCheck }: { state: CodexState | null; onCheck: () => void }) {
  return (
    <div>
      <p className="mb-1.5 px-0.5 text-[12px] font-medium">ChatGPT subscription</p>
      <div role="status" className="space-y-2 px-0.5 text-[12px] leading-snug text-muted-foreground select-text">
        {state ? <CodexNews state={state} /> : <p>Looking for Codex.</p>}
      </div>
      {state && state.state !== "ready" && (
        <Button className="mt-2.5" onClick={onCheck}>
          Check again
        </Button>
      )}
    </div>
  );
}

function CodexNews({ state }: { state: CodexState }) {
  switch (state.state) {
    case "ready":
      return state.models.length > 0 ? <p>Codex is signed in with ChatGPT. No key is needed.</p> : <p>Codex is signed in, but your plan offers no model that can read a picture.</p>;
    case "missing":
      return (
        <>
          <p>Codex, OpenAI&apos;s own program, was not found. Install it, then sign in with ChatGPT. In a terminal:</p>
          <Typed>npm install -g @openai/codex</Typed>
          <Typed>codex login</Typed>
        </>
      );
    case "signed-out":
      return (
        <>
          <p>Codex is here, but not signed in. In a terminal, run this and sign in with ChatGPT:</p>
          <Typed>codex login</Typed>
        </>
      );
    case "other-account":
      return (
        <>
          <p>Codex is signed in with an API key, which is paid for by use. In a terminal, run this and sign in with ChatGPT:</p>
          <Typed>codex login</Typed>
        </>
      );
    case "failed":
      return <p className="text-danger">{state.message}</p>;
  }
}

/** Something to write in a terminal. */
function Typed({ children }: { children: string }) {
  return <code className="block rounded-[7px] bg-muted px-2 py-1 font-mono text-[11.5px] text-foreground">{children}</code>;
}
