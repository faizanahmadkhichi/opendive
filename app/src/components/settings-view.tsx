import { ArrowLeft, ChevronDown } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button, Choice } from "@/components/ui";
import { type Desktop, messageOf, type ProviderName, type Settings } from "@/lib/desktop";
import { isListed, MODELS } from "@/lib/models";
import { spentText } from "@/lib/spent";

const PROVIDERS: { value: ProviderName; label: string }[] = [
  { value: "openrouter", label: "OpenRouter" },
  { value: "openai", label: "OpenAI" },
];

/** Where each provider gives out its keys. */
const KEYS_FROM: Record<ProviderName, string> = {
  openrouter: "openrouter.ai/keys",
  openai: "platform.openai.com/api-keys",
};

/** The choice in the list that lets a model be written by hand. No model has this name. */
const CUSTOM = "custom";

const field =
  "block h-9 w-full rounded-[9px] bg-muted px-3 text-[13px] outline-none select-text shadow-[inset_0_0_0_0.5px_var(--border)] transition-shadow placeholder:text-ink-quiet focus:shadow-[inset_0_0_0_0.5px_var(--border),0_0_0_3px_color-mix(in_oklch,var(--ring)_26%,transparent)]";

/**
 * Which model to ask, and the key for it: the provider, its key and, for those who want another
 * than the usual one, the model. The key is saved on this computer and never shown again.
 */
export function SettingsView({ desktop, onDone }: { desktop: Desktop; /** Back to the panel. `changed`: something was saved or forgotten. */ onDone: (changed: boolean) => void }) {
  const [saved, setSaved] = useState<Settings | null>(null);
  const [provider, setProvider] = useState<ProviderName>("openrouter");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [custom, setCustom] = useState(false);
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
        setCustom(!isListed(settings.provider, settings.model));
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

  // A key saved for this provider stays as it is unless another is written.
  const kept = saved?.provider === provider;
  const ready = !busy && Boolean(key.trim() || kept) && (!custom || Boolean(model.trim()));

  // Providers name their models differently, so a model chosen for one is not carried to the other.
  function changeProvider(next: ProviderName) {
    if (next === provider) return;
    const named = saved?.provider === next ? saved.model : "";
    setProvider(next);
    setModel(named);
    setCustom(!isListed(next, named));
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
    <section aria-label="Model settings" className="arrive flex min-h-0 flex-1 flex-col px-3 pb-3">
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
        <h1 className="text-[14px] font-semibold tracking-tight">Model</h1>
      </div>
      <form
        className="space-y-4 rounded-2xl bg-surface p-4 shadow-float"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) void finish(desktop.saveSettings({ provider, key, model }));
        }}
      >
        <Choice label="Provider" options={PROVIDERS} value={provider} disabled={busy} onChange={changeProvider} />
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
        <div>
          <label htmlFor={modelId} className="mb-1.5 block px-0.5 text-[12px] font-medium">
            Model
          </label>
          <div className="relative">
            <select id={modelId} value={custom ? CUSTOM : model} disabled={busy} onChange={(event) => changeModel(event.target.value)} className={`${field} appearance-none pr-8`}>
              <option value={CUSTOM}>Custom</option>
              {MODELS[provider].map((each) => (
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
        {error || "The key is kept on this computer and sent only to the provider."}
      </p>
      {spent && <p className="mt-1 px-2 text-[12px] leading-snug text-muted-foreground tabular-nums select-text">Spent through opendive on this computer: {spent}.</p>}
    </section>
  );
}
