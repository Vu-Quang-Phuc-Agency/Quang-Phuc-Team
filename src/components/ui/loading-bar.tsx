/** Thin indeterminate progress bar used by route-level loading states. */
export function LoadingBar() {
  return (
    <div aria-hidden className="h-0.5 w-full overflow-hidden rounded-full bg-brand-tint">
      <div className="h-full w-1/3 loading-bar rounded-full bg-brand" />
    </div>
  );
}
