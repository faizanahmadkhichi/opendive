/**
 * The page is sheets on a grey ground: one per part of the page. What is on a sheet keeps to a
 * column in its middle, unless it is `wide`: then it goes from edge to edge.
 */
export function Sheet({ id, className = "py-20 sm:py-28", wide = false, children }: { id?: string; className?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={`mx-auto max-w-[88rem] scroll-mt-3 rounded-[20px] bg-sheet ring-1 ring-black/[0.04] dark:ring-white/[0.05] ${className}`}>
      {wide ? children : <div className="mx-auto max-w-6xl px-5 sm:px-8">{children}</div>}
    </section>
  );
}

/** Two lines, the second quieter. */
export function Title({ first, second }: { first: string; second: string }) {
  return (
    <h2 className="text-center text-[2.25rem] leading-[1.05] font-normal tracking-[-0.045em] text-balance sm:text-5xl">
      {first}
      <span className="block text-ink-quiet">{second}</span>
    </h2>
  );
}
