"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { LogoMark, Wordmark } from "@/components/brand/Logo";
import { setHomeFeedTab, useHomeFeedTab, type HomeFeedTab } from "@/lib/homeFeedTabStore";
import { buzz, HAPTIC } from "@/lib/haptics";

const HIDE_THRESHOLD_PX = 24;
export const APP_HEADER_HEIGHT = 56;

const FEED_TABS: { key: HomeFeedTab; label: string; wideOnly?: boolean }[] = [
  { key: "forYou", label: "For you" },
  { key: "following", label: "Following" },
  { key: "trending", label: "Trending" },
  { key: "latest", label: "Latest", wideOnly: true },
];

// Feed 2a header: logo mark + feed switch on the left, your avatar on the
// right. Off Home the switch is replaced by the lowercase wordmark.
export function AppHeader({ avatarUrl, username }: { avatarUrl: string | null; username: string }) {
  const [hidden, setHidden] = useState(false);
  const lastScrollTop = useRef(0);
  const pathname = usePathname();
  const onHome = pathname === "/home";
  const tab = useHomeFeedTab();

  useEffect(() => {
    // Capture-phase so nested scroll containers (FullScreenFeed) count too.
    const onScroll = (e: Event) => {
      const target = e.target as HTMLElement | Document;
      const top = target instanceof Document ? document.documentElement.scrollTop : target.scrollTop;
      if (top <= HIDE_THRESHOLD_PX) setHidden(false);
      else if (top > lastScrollTop.current) setHidden(true);
      else if (top < lastScrollTop.current) setHidden(false);
      lastScrollTop.current = top;
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);

  return (
    <header
      className={clsx(
        "fixed inset-x-0 top-0 z-30 bg-background/90 backdrop-blur-xl transition-transform duration-300",
        hidden && "-translate-y-full"
      )}
      style={{ paddingTop: "var(--safe-top)" }}
    >
      <div className="mx-auto flex items-center justify-between px-5" style={{ height: APP_HEADER_HEIGHT }}>
        <div className="flex min-w-0 items-center gap-[18px]">
          <Link href="/home" aria-label="This or That home" className="tap-scale shrink-0">
            <LogoMark size={26} />
          </Link>
          {onHome ? (
            <nav className="flex min-w-0 items-center gap-[18px]" aria-label="Feed">
              {FEED_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    if (t.key !== tab) buzz(HAPTIC.tap);
                    setHomeFeedTab(t.key);
                  }}
                  aria-pressed={tab === t.key}
                  className={clsx(
                    "shrink-0 text-base transition-colors",
                    t.wideOnly && "hidden min-[420px]:inline",
                    tab === t.key ? "font-semibold text-text-primary" : "font-medium text-text-muted"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </nav>
          ) : (
            <Link href="/home" className="-ml-2.5">
              <Wordmark size={19} />
            </Link>
          )}
        </div>

        <Link href="/profile" data-tour="tab-profile" aria-label="Your profile" className="tap-scale shrink-0">
          <Avatar name={username} src={avatarUrl} size={32} />
        </Link>
      </div>
    </header>
  );
}
