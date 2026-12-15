import { Minus, X } from "lucide-react";
import { Logo } from "@/components/logo";

/** The window's own top edge: it has no system title bar. Drag it to move the window. */
export function TitleBar({ onMinimize, onClose }: { onMinimize: () => void; onClose: () => void }) {
  return (
    <header data-tauri-drag-region className="flex h-12 shrink-0 items-center gap-2 pr-2 pl-4">
      <span className="pointer-events-none flex items-center gap-2">
        <Logo />
        <span className="text-[14px] font-semibold tracking-tight">opendive</span>
      </span>
      <span className="pointer-events-none flex-1" />
      <WindowButton label="Minimize" onClick={onMinimize}>
        <Minus size={15} />
      </WindowButton>
      <WindowButton label="Close" onClick={onClose} danger>
        <X size={15} />
      </WindowButton>
    </header>
  );
}

function WindowButton({ label, danger, onClick, children }: { label: string; danger?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors ${danger ? "hover:bg-danger-soft hover:text-danger" : "hover:bg-muted hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}
