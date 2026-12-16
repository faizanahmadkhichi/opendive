import clsx from "clsx";
import { ArrowLeft } from "lucide-react";

/** A button: ink for the one main action in view, plain for the rest. */
export function Button({
  variant = "plain",
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "ink" | "plain" }) {
  return <button type={type} className={clsx("btn", variant === "ink" ? "btn-ink" : "btn-plain", className)} {...props} />;
}

/** A few choices side by side, with the picked one raised. */
export function Choice<T extends string>({
  label,
  options,
  value,
  disabled = false,
  className,
  onChange,
}: {
  /** What is being chosen, for a screen reader. */
  label: string;
  options: { value: T; label: string }[];
  value: T;
  disabled?: boolean;
  className?: string;
  onChange: (value: T) => void;
}) {
  const picked = Math.max(
    0,
    options.findIndex((each) => each.value === value),
  );
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={clsx("relative grid shrink-0 rounded-[9px] bg-muted p-[3px] shadow-[inset_0_0_0_0.5px_var(--border)] transition-opacity", disabled && "opacity-60", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {/* The raised plate under the picked choice. It slides. */}
      <span
        aria-hidden="true"
        className="absolute top-[3px] bottom-[3px] left-[3px] rounded-[6px] bg-surface shadow-raised transition-transform duration-300 ease-land"
        style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${picked * 100}%)` }}
      />
      {options.map((each) => (
        <button
          key={each.value}
          type="button"
          role="radio"
          aria-checked={each.value === value}
          disabled={disabled}
          onClick={() => onChange(each.value)}
          className={clsx(
            "relative h-[26px] rounded-[6px] text-[12px] font-medium transition-colors",
            each.value === value ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {each.label}
        </button>
      ))}
    </div>
  );
}

/** What takes the place of the panel under its title bar, with the way back. */
export function Page({ title, label, onBack, children }: { title: string; /** For a screen reader. */ label: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <section aria-label={label} className="arrive min-h-0 flex-1 overflow-y-auto px-3 pb-3">
      <div className="flex items-center gap-1 pb-2">
        <button
          type="button"
          aria-label="Back"
          title="Back"
          onClick={onBack}
          className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft size={15} />
        </button>
        <h1 className="text-[14px] font-semibold tracking-tight">{title}</h1>
      </div>
      {children}
    </section>
  );
}

/** One setting in the list: its name, a few words about it, and what changes it. */
export function SettingRow({ name, about, problem, children }: { name: string; about: string; problem?: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3">
      <div className="flex min-h-8 items-center gap-1.5">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium">{name}</p>
          <p className="truncate text-[11.5px] text-muted-foreground">{about}</p>
        </div>
        {children}
      </div>
      {problem && (
        <p role="alert" className="mt-1.5 text-[11.5px] leading-snug text-danger select-text">
          {problem}
        </p>
      )}
    </div>
  );
}
