// Skeleton in the shape of a feed card (States.dc.html "loading").
export function LoadingScreen() {
  return (
    <div className="flex h-full min-h-[50vh] flex-col gap-3 px-4 pt-3" aria-busy="true" aria-label="Loading">
      <div className="flex items-center gap-2.5 px-1">
        <span className="h-7 w-7 animate-pulse rounded-full bg-surface-raised" />
        <span className="h-3 w-16 animate-pulse rounded-full bg-surface-raised" />
        <span className="h-3 w-20 animate-pulse rounded-full bg-surface-raised" />
      </div>
      <span className="mt-2 h-7 w-4/5 animate-pulse rounded-xl bg-surface-raised" />
      <span className="h-7 w-1/2 animate-pulse rounded-xl bg-surface-raised" />
      <div className="mt-2 flex gap-1" style={{ height: "clamp(280px, 52dvh, 460px)" }}>
        <span className="flex-1 animate-pulse rounded-l-[28px] rounded-r-lg bg-surface-raised" />
        <span className="flex-1 animate-pulse rounded-l-lg rounded-r-[28px] bg-accent-soft" />
      </div>
    </div>
  );
}
