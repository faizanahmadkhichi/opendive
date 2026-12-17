import { ArrowUpRight, Minus, Settings, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { onMac } from "@/lib/mac";

/**
 * The window's own top edge. Drag it to move the window. On Windows there is no system title bar, so
 * it has the window's buttons; macOS draws its own over the left of it. When a newer version is out
 * it says so: pressing that opens the account page, where the installer is.
 */
export function TitleBar({ newer, onUpdate, onSettings, onMinimize, onClose, mac = onMac() }: { newer: string; onUpdate: () => void; /** Null while they cannot be changed. */ onSettings: (() => void) | null; onMinimize: () => void; onClose: () => void; mac?: boolean }) {
  return (
    <header data-tauri-drag-region className={`flex h-12 shrink-0 items-center gap-2 pr-2 ${mac ? "pl-[88px]" : "pl-4"}`}>
      <span className="pointer-events-none flex items-center gap-2">
        <Logo />
        <span className="text-[14px] font-semibold tracking-tight">opendive</span>
      </span>
      <span className="pointer-events-none flex-1" />
      {newer && (
        <button
          type="button"
          title="Opens your account, where the new installer is"
          onClick={onUpdate}
          className="mr-1 flex h-7 items-center gap-1 rounded-full bg-muted pr-2 pl-2.5 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Version {newer} is out <ArrowUpRight size={13} aria-hidden />
        </button>
      )}
      <WindowButton label="Settings" onClick={onSettings}>
        <Settings size={14} />
      </WindowButton>
      {!mac && (
        <>
          <WindowButton label="Minimize" onClick={onMinimize}>
            <Minus size={15} />
          </WindowButton>
          <WindowButton label="Close" onClick={onClose} danger>
            <X size={15} />
          </WindowButton>
        </>
      )}
    </header>
  );
}

function WindowButton({ label, danger, onClick, children }: { label: string; danger?: boolean; onClick: (() => void) | null; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={!onClick}
      onClick={onClick ?? undefined}
      className={`grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors disabled:pointer-events-none disabled:opacity-40 ${danger ? "hover:bg-danger-soft hover:text-danger" : "hover:bg-muted hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}
