import { ChevronDown } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button, Choice, Page } from "@/components/ui";
import { type CodexState, type Desktop, messageOf, type OllamaState, type ProviderName, type Settings } from "@/lib/desktop";
import { isKeyProvider, isListed, type KeyProvider, MODELS } from "@/lib/models";
import { spentText } from "@/lib/spent";

const PROVIDERS: { value: ProviderName; label: string }[] = [
  { value: "openrouter", label: "OpenRouter" },
  { value: "openai", label: "OpenAI" },
  { value: "gemini", label: "Gemini" },
  { value: "chatgpt", label: "ChatGPT" },
  { value: "ollama", label: "Ollama" },
  { value: "server", label: "Server" },
];

/** Where each provider gives out its keys. */
const KEYS_FROM: Record<KeyProvider, string> = {
  openrouter: "openrouter.ai/keys",
  openai: "platform.openai.com/api-keys",
  gemini: "aistudio.google.com/apikey",
};

/** Where what is sent goes, said under the form. */
const GOES_TO: Record<ProviderName, string> = {
  openrouter: "Your key is stored on this computer and sent only to the provider.",
  openai: "Your key is stored on this computer and sent only to the provider.",
  gemini: "Your key is stored on this computer and sent only to Google. Your voice is transcribed on this computer.",
  chatgpt: "Tasks and screenshots go to OpenAI through Codex and count toward your plan's limits. Your voice is transcribed on this computer.",
  ollama: "Tasks, screenshots and your voice stay on this computer.",
  server: "Tasks, screenshots and your key go only to this server. Your voice does too, if the server supports speech. Otherwise it is transcribed on this computer.",
};

/** The choice in the list that lets a model be written by hand. No model has this name. */
const CUSTOM = "custom";

/** Whether a model has to be written by hand, for a provider whose models are listed here. */
const byHand = (provider: ProviderName, model: string) => isKeyProvider(provider) && !isListed(provider, model);

const field =
  "block h-9 w-full rounded-[9px] bg-muted px-3 text-[13px] outline-none select-text shadow-[inset_0_0_0_0.5px_var(--border)] transition-shadow placeholder:text-ink-quiet focus:shadow-[inset_0_0_0_0.5px_var(--border),0_0_0_3px_color-mix(in_oklch,var(--ring)_26%,transparent)]";

/**
 * Which model to ask, and the key for it: the provider, its key and, for those who want another
 * than the usual one, the model. The key is saved on this computer and never shown again. A ChatGPT
 * subscription and Ollama have no key: in its place is whether Codex, or Ollama, is ready. A server of
 * one's own has an address, and a key only if it wants one.
 */
export function ModelSettings({ desktop, onDone }: { desktop: Desktop; /** Back to where it was opened from. `changed`: something was saved or forgotten. */ onDone: (changed: boolean) => void }) {
  const [saved, setSaved] = useState<Settings | null>(null);
  const [provider, setProvider] = useState<ProviderName>("openrouter");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [address, setAddress] = useState("");
  const [custom, setCustom] = useState(false);
  // What Codex says of itself. Nothing while it is asked.
  const [codex, setCodex] = useState<CodexState | null>(null);
  const [ollama, setOllama] = useState<OllamaState | null>(null);
  const [checks, setChecks] = useState(0);
  const [spent, setSpent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const keyId = useId();
  const modelId = useId();
  const addressId = useId();

  useEffect(() => {
    let current = true;
    desktop.settings().then(
      (settings) => {
        if (!current || !settings) return;
        setSaved(settings);
        setProvider(settings.provider);
        setModel(settings.model);
        setAddress(settings.address);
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

  // Codex or Ollama is asked when it is chosen, and again when the person has done what it needed.
  const subscription = provider === "chatgpt";
  const server = provider === "server";
  useEffect(() => {
    let current = true;
    const failed = (failure: unknown) => ({ state: "failed" as const, message: messageOf(failure) });
    if (provider === "chatgpt") void desktop.codexState().catch(failed).then((state) => current && setCodex(state));
    if (provider === "ollama") void desktop.ollamaState().catch(failed).then((state) => current && setOllama(state));
    return () => {
      current = false;
    };
  }, [desktop, provider, checks]);

  function checkAgain() {
    setCodex(null);
    setOllama(null);
    setChecks((checks) => checks + 1);
  }

  // Codex and Ollama list their own models. One they no longer offer gives way to the first.
  const lister = subscription ? codex : provider === "ollama" ? ollama : null;
  const listing = subscription || provider === "ollama";
  const found = lister?.state === "ready" ? lister.models : [];
  // The first model of a plan is its usual one, which is saved as "" so that it follows the plan.
  const offered = isKeyProvider(provider) ? MODELS[provider] : subscription ? found.map((each, index) => (index === 0 ? { value: "", label: `${each.label} (default)` } : each)) : found;
  const chosen = listing && !offered.some((each) => each.value === model) ? (offered[0]?.value ?? "") : model;

  // A key saved for this provider stays as it is unless another is written. A server's stays with its address.
  const kept = saved?.provider === provider && (!server || saved.address === address.trim());
  const named = Boolean(model.trim());
  const ready = !busy && (listing ? offered.length > 0 : server ? Boolean(address.trim()) && named : Boolean(key.trim() || kept) && (!custom || named));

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
    <Page title="Model" label="Model settings" onBack={() => onDone(false)}>
      <form
        className="space-y-4 rounded-2xl bg-surface p-4 shadow-float"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) void finish(desktop.saveSettings({ provider, key: listing ? "" : key, model: chosen, address: server ? address : "" }));
        }}
      >
        <Choice label="Provider" options={PROVIDERS} value={provider} disabled={busy} className="[&_button]:text-[11px] [&_button]:tracking-tight" onChange={changeProvider} />
        {server && (
          <div>
            <label htmlFor={addressId} className="mb-1.5 block px-0.5 text-[12px] font-medium">
              Address
            </label>
            <input
              id={addressId}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="http://localhost:1234/v1"
              autoComplete="off"
              spellCheck={false}
              className={`${field} font-mono text-[12px]`}
            />
          </div>
        )}
        {listing ? (
          <Program title={subscription ? "ChatGPT subscription" : "On this computer"} ready={lister?.state === "ready"} onCheck={lister && checkAgain}>
            {subscription ? codex ? <CodexNews state={codex} /> : <p>Checking for Codex…</p> : ollama ? <OllamaNews state={ollama} /> : <p>Checking for Ollama…</p>}
          </Program>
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
              placeholder={kept ? (saved.keyEnd ? `Saved, ends in ${saved.keyEnd}` : "Saved") : server ? "Optional" : "Paste your key"}
              autoComplete="off"
              spellCheck={false}
              className={field}
            />
            {isKeyProvider(provider) && <p className="mt-1.5 px-0.5 text-[11.5px] text-muted-foreground select-text">Get one at {KEYS_FROM[provider]}</p>}
          </div>
        )}
        {(server || offered.length > 0) && (
          <div>
            <label htmlFor={modelId} className="mb-1.5 block px-0.5 text-[12px] font-medium">
              Model
            </label>
            {server ? (
              <ModelName id={modelId} value={model} placeholder="model-name" onChange={setModel} />
            ) : (
              <div className="relative">
                <select id={modelId} value={custom ? CUSTOM : chosen} disabled={busy} onChange={(event) => changeModel(event.target.value)} className={`${field} appearance-none pr-8`}>
                  {!listing && <option value={CUSTOM}>Custom</option>}
                  {offered.map((each) => (
                    <option key={each.value} value={each.value}>
                      {each.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground" />
              </div>
            )}
            {custom && <ModelName label="Model name" value={model} placeholder={provider === "openrouter" ? "maker/model-name" : "model-name"} className="mt-2" onChange={setModel} />}
            {(custom || server) && <p className="mt-1.5 px-0.5 text-[11.5px] text-muted-foreground">The model must support images.</p>}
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
        {error || GOES_TO[provider]}
      </p>
      {/* What was spent was spent on keys. A subscription and a model of one's own add nothing to it. */}
      {spent && isKeyProvider(provider) && <p className="mt-1 px-2 text-[12px] leading-snug text-muted-foreground tabular-nums select-text">Total cost on this computer: {spent}.</p>}
    </Page>
  );
}

/** A model's name, written by hand. */
function ModelName({ label, className = "", onChange, ...props }: { id?: string; label?: string; value: string; placeholder: string; className?: string; onChange: (name: string) => void }) {
  return <input aria-label={label} onChange={(event) => onChange(event.target.value)} autoComplete="off" spellCheck={false} className={`${field} font-mono text-[12px] ${className}`} {...props} />;
}

/** Whether a program on this computer is ready to be asked and, when it is not, what to do about it. `onCheck` is null until it has answered. */
function Program({ title, ready, onCheck, children }: { title: string; ready: boolean; onCheck: (() => void) | null; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 px-0.5 text-[12px] font-medium">{title}</p>
      <div role="status" className="space-y-2 px-0.5 text-[12px] leading-snug text-muted-foreground select-text">
        {children}
      </div>
      {onCheck && !ready && (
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
      return state.models.length > 0 ? <p>Codex is signed in with ChatGPT. No key is needed.</p> : <p>Codex is signed in, but your plan has no model that supports images.</p>;
    case "missing":
      return (
        <>
          <p>Codex was not found. To install it and sign in with ChatGPT, run these in a terminal:</p>
          <Typed>npm install -g @openai/codex</Typed>
          <Typed>codex login</Typed>
        </>
      );
    case "signed-out":
      return (
        <>
          <p>Codex is not signed in. Run this in a terminal and sign in with ChatGPT:</p>
          <Typed>codex login</Typed>
        </>
      );
    case "other-account":
      return (
        <>
          <p>Codex is signed in with an API key, which is billed by use. Run this in a terminal and sign in with ChatGPT:</p>
          <Typed>codex login</Typed>
        </>
      );
    case "failed":
      return <p className="text-danger">{state.message}</p>;
  }
}

function OllamaNews({ state }: { state: OllamaState }) {
  switch (state.state) {
    case "ready":
      return <p>Ollama is running. Only models that support images are listed.</p>;
    case "missing":
      return <p>Ollama is not running. Open it, or install it from ollama.com.</p>;
    case "no-models":
      return (
        <>
          <p>Ollama has no model that supports images. To get one, run this in a terminal:</p>
          <Typed>ollama pull qwen3-vl:4b</Typed>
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
