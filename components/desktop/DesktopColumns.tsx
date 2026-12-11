import type { ReactNode } from "react";
import { FixedRail } from "@/components/desktop/FixedRail";

// Desktop v2.1 (Desktop v2.1.dc.html): the feed or debate column plus a
// fixed right rail from 1100px. The rail never scrolls; the feed takes the
// room. Below 1024px this is a plain pass-through.
export const DESK_FRAME = "lg:mx-auto lg:w-[640px] desk:w-[1008px] xl:w-[1080px]";

export function DesktopColumns({ children, rail, fill = false }: { children: ReactNode; rail?: ReactNode; fill?: boolean }) {
  return (
    <div className={`${DESK_FRAME} lg:flex lg:gap-7 xl:gap-10 ${fill ? "h-full" : ""}`}>
      <div className={`min-w-0 lg:w-[640px] lg:shrink-0 lg:border-x lg:border-border desk:w-[680px] xl:w-[720px] ${fill ? "h-full" : ""}`}>
        {children}
      </div>
      {rail && (
        <aside className="hidden w-[300px] shrink-0 desk:block xl:w-[320px]">
          <div className={`sticky top-0 ${fill ? "h-full" : "h-[calc(100dvh-56px)]"}`}>
            <FixedRail>{rail}</FixedRail>
          </div>
        </aside>
      )}
    </div>
  );
}
