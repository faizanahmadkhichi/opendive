import clsx from "clsx";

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
