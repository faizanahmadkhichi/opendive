/** The mark: a pointer diving down and to the left. The app's icon is the same drawing. */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <path d="M9.5 23 12.6 9.4a.8.8 0 0 1 1.4-.33l9.1 10.2a.8.8 0 0 1-.5 1.33l-5 .52-2.4 4.4a.8.8 0 0 1-1.47-.2Z" fill="#fff" transform="rotate(-200 16 16)" />
    </svg>
  );
}

/** The mark with the name beside it. */
export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <Logo />
      <span className="text-[15px] font-semibold tracking-tight">opendive</span>
    </span>
  );
}
