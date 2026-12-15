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
