import type { ReactNode } from "react";
import { FixedRail } from "@/components/desktop/FixedRail";

// Desktop v2.1 (Desktop v2.1.dc.html): the feed or debate column plus a
// fixed right rail from 1100px. The rail never scrolls; the feed takes the
// room. Below 1024px this is a plain pass-through.
export const DESK_FRAME = "lg:mx-auto lg:w-[640px] desk:w-[1008px] xl:w-[1080px]";

// fill: true = full height everywhere (Home's snap feed); "mobile" = full
// height on phones only, so a desktop column can grow and scroll (Play).
export function DesktopColumns({ children, rail, fill = false }: { children: ReactNode; rail?: ReactNode; fill?: boolean | "mobile" }) {
  // min-height = the scroll area under the 56px header, above its 92px bottom pad.
  const h = fill === "mobile" ? "h-full lg:h-auto lg:min-h-[calc(100dvh-148px)]" : fill ? "h-full" : "";
  return (
    <div className={`${DESK_FRAME} lg:flex lg:gap-7 xl:gap-10 ${h}`}>
      <div className={`min-w-0 lg:w-[640px] lg:shrink-0 lg:border-x lg:border-border desk:w-[680px] xl:w-[720px] ${h}`}>
        {children}
      </div>
      {rail && (
        // The aside only holds the space; the rail itself is pinned to the
        // screen (position: fixed) so no scrolling anywhere can move it.
        // Its left edge = centre of the area right of the 72px icon rail,
        // minus half the frame, plus feed + gap: 50vw + 240px at desk
        // (1008 frame, 680 + 28), 50vw + 256px at xl (1080, 720 + 40).
        <aside className="hidden w-[300px] shrink-0 desk:block xl:w-[320px]">
          <div className="fixed bottom-0 top-14 w-[300px] desk:left-[calc(50vw+240px)] xl:left-[calc(50vw+256px)] xl:w-[320px]">
            <FixedRail>{rail}</FixedRail>
          </div>
        </aside>
      )}
    </div>
  );
}
