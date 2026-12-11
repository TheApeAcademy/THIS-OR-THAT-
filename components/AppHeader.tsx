"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { LogoMark, Wordmark } from "@/components/brand/Logo";
import { FEED_REFRESH_EVENT, setHomeFeedTab, useHomeFeedTab, type HomeFeedTab } from "@/lib/homeFeedTabStore";
import { buzz, HAPTIC } from "@/lib/haptics";

const HIDE_THRESHOLD_PX = 24;
export const APP_HEADER_HEIGHT = 56;

// Only the tab destinations carry the logo header; inner pages (a poll,
// a topic, settings...) get their own back-chevron bar per Inner Pages.dc.html.
const HEADER_ROUTES = ["/home", "/discover", "/play", "/notifications", "/groups", "/duels"];
// Pages that draw their own top bar (poll detail, Create's Back/Post row).
const BARE_ROUTES = ["/comparison/", "/create"];
export const BACK_BAR_HEIGHT = 48;

export type HeaderMode = "tab" | "back" | "bare";
export function useHeaderMode(): HeaderMode {
  const pathname = usePathname() ?? "";
  if (HEADER_ROUTES.includes(pathname)) return "tab";
  if (pathname === "/profile" || BARE_ROUTES.some((r) => pathname.startsWith(r))) return "bare";
  return "back";
}
export function useShowsAppHeader() {
  return useHeaderMode() === "tab";
}

export function appHeaderPadding(mode: HeaderMode | null) {
  if (mode === "tab") return `calc(var(--safe-top) + ${APP_HEADER_HEIGHT}px)`;
  if (mode === "back") return `calc(var(--safe-top) + ${BACK_BAR_HEIGHT}px)`;
  return "var(--safe-top)";
}

/** Inner pages: just a back chevron (Inner Pages.dc.html). */
export function BackBar() {
  const router = useRouter();
  return (
    <header
      className="fixed inset-x-0 top-0 z-30 lg:left-[72px] bg-background/90 backdrop-blur-xl"
      style={{ paddingTop: "var(--safe-top)" }}
    >
      <div className="flex items-center px-3" style={{ height: BACK_BAR_HEIGHT }}>
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/home"))}
          aria-label="Back"
          className="tap-scale flex h-10 w-10 items-center justify-center rounded-full text-text-primary"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="m15 5-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}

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
  const mode = useHeaderMode();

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

  if (mode === "back") return <BackBar />;
  if (mode === "bare") return null;

  return (
    <header
      className={clsx(
        "fixed inset-x-0 top-0 z-30 lg:left-[72px] bg-background/90 backdrop-blur-xl transition-transform duration-300",
        hidden && "-translate-y-full"
      )}
      style={{ paddingTop: "var(--safe-top)" }}
    >
      <div className="mx-auto flex items-center justify-between px-5 lg:w-[640px] desk:w-[1028px] 2xl:w-[1048px]" style={{ height: APP_HEADER_HEIGHT }}>
        <div className="flex min-w-0 items-center gap-[18px]">
          <Link href="/home" aria-label="This or That home" className="tap-scale shrink-0 lg:hidden">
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
              <button
                type="button"
                aria-label="Refresh feed"
                title="Refresh"
                onClick={() => {
                  buzz(HAPTIC.tap);
                  window.dispatchEvent(new Event(FEED_REFRESH_EVENT));
                }}
                className="tap-scale -ml-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-raised hover:text-text-primary"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <path d="M21 4v5h-5" />
                </svg>
              </button>
            </nav>
          ) : (
            <Link href="/home" className="-ml-2.5 lg:hidden">
              <Wordmark size={19} />
            </Link>
          )}
        </div>

        <Link href="/profile" data-tour="tab-profile" aria-label="Your profile" className="tap-scale shrink-0 lg:hidden">
          <Avatar name={username} src={avatarUrl} size={32} />
        </Link>
      </div>
    </header>
  );
}
