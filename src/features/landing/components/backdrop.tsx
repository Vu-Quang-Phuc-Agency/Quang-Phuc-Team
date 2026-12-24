/** Layered page background for the home page (design system §11): grid, two soft auras, grain. */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[1100px] overflow-hidden">
      <div className="landing-grid absolute inset-0" />
      <div className="landing-aura absolute -top-40 left-[8%] size-[560px] rounded-full" />
      <div className="landing-aura absolute top-[180px] -right-40 size-[480px] rounded-full opacity-70" />
      <div className="absolute inset-x-0 bottom-0 h-64 bg-linear-to-b from-transparent to-bg" />
    </div>
  );
}

export function Grain() {
  return <div aria-hidden className="landing-noise pointer-events-none fixed inset-0 z-[55]" />;
}
