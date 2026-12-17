import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { ShortcutSetting } from "@/components/shortcut-setting";
import { Button, Page, SettingRow } from "@/components/ui";
import { type Desktop, messageOf } from "@/lib/desktop";

/** The settings: one row each. One that takes more than a row, as the model does, has a page of its own. */
export function SettingsView({ desktop, model, onModel, onBack }: { desktop: Desktop; model: string; onModel: () => void; onBack: () => void }) {
  const [error, setError] = useState("");

  function openLogs() {
    setError("");
    desktop.openLogs().catch((failure: unknown) => setError(messageOf(failure)));
  }

  return (
    <Page title="Settings" label="Settings" onBack={onBack}>
      <div className="divide-y divide-border overflow-hidden rounded-2xl bg-surface shadow-float">
        <button type="button" aria-label="Model" onClick={onModel} className="block w-full text-left transition-colors hover:bg-muted">
          <SettingRow name="Model" about={model || "Not set up"}>
            <ChevronRight size={15} aria-hidden="true" className="text-muted-foreground" />
          </SettingRow>
        </button>
        <ShortcutSetting desktop={desktop} />
        <SettingRow name="Log" about="Stored on this computer" problem={error}>
          <Button onClick={openLogs}>Open</Button>
        </SettingRow>
      </div>
    </Page>
  );
}
