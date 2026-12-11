import type { ReactNode } from "react";

// Desktop v2: the feed or debate in one 640px column, centred, with the right
// rail beside it from 1280px. Below 1024px this is a plain pass-through.
export const DESK_FRAME = "lg:mx-auto lg:w-[640px] desk:w-[1028px] 2xl:w-[1048px]";

export function DesktopColumns({ children, rail, fill = false }: { children: ReactNode; rail?: ReactNode; fill?: boolean }) {
  return (
    <div className={`${DESK_FRAME} lg:flex lg:gap-12 ${fill ? "h-full" : ""}`}>
      <div className={`min-w-0 lg:w-[640px] lg:shrink-0 lg:border-x lg:border-border ${fill ? "h-full" : ""}`}>{children}</div>
      {rail && (
        <aside className="hidden w-[340px] shrink-0 desk:block 2xl:w-[360px]">
          <div className={fill ? "no-scrollbar h-full overflow-y-auto" : "sticky top-0"}>{rail}</div>
        </aside>
      )}
    </div>
  );
}
