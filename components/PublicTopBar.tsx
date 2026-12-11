import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/brand/Logo";

/**
 * Persistent header for every unauthenticated/public route (/d/[id], /card/
 * [slug], /explore). Logo returns to the general public feed rather than "/"
 * (which just redirects to the auth-gated /home) - that's what makes "go
 * back to a general feed" actually reachable after landing on one piece of
 * shared content. `next` carries the current path through login/signup so a
 * visitor returns to what they were looking at instead of a generic /home.
 */
export function PublicTopBar({ next }: { next?: string }) {
  const suffix = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <div className="sticky top-0 z-20 -mx-4 mb-1 flex items-center justify-between bg-background/80 px-4 py-3 backdrop-blur-xl">
      <Link href="/explore" className="flex items-center gap-1.5">
        <LogoMark size={22} />
        <Wordmark size={15} />
      </Link>
      <div className="flex items-center gap-2">
        <Link href={`/login${suffix}`} className="tap-scale px-2 py-1.5 text-[13px] text-text-secondary">
          Sign in
        </Link>
        <Link href={`/signup${suffix}`} className="tap-scale rounded-full bg-this px-3.5 py-1.5 text-[13px] font-semibold text-this-contrast">
          Sign up
        </Link>
      </div>
    </div>
  );
}
