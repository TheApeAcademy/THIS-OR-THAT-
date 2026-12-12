"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { LogoMark, Wordmark } from "@/components/brand/Logo";

const PATHS: Record<string, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  discover: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  play: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="4" />
      <path d="m10 9 5 3-5 3z" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  predict: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 3" />
    </>
  ),
  groups: (
    <>
      <circle cx="9" cy="9" r="3.5" />
      <circle cx="17" cy="10" r="2.5" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 20c0-2 1-4 3.5-4S22 18 22 20" />
    </>
  ),
  saved: <path d="M6 3h12v18l-6-4-6 4z" />,
};

const LINKS = [
  { href: "/home", label: "Home", icon: "home", tour: "tab-home" },
  { href: "/discover", label: "Discover", icon: "discover", tour: "tab-discover" },
  { href: "/play", label: "Play", icon: "play", tour: "tab-play" },
  { href: "/notifications", label: "Activity", icon: "bell", tour: "tab-notifications" },
  { href: "/predictions", label: "Predictions", icon: "predict" },
  { href: "/groups", label: "Groups", icon: "groups" },
  { href: "/saved", label: "Saved", icon: "saved" },
];

export const RAIL_WIDTH = 72;

// Desktop v2 (design, section 02): a 72px icon rail that opens to 248px with
// labels on hover or keyboard focus, sliding over the page instead of
// pushing it. Opening waits 150ms so passing the mouse across doesn't flash it.
export function DesktopRail({
  unreadCount = 0,
  avatarUrl,
  username,
}: {
  unreadCount?: number;
  avatarUrl: string | null;
  username: string;
}) {
  const pathname = usePathname() ?? "";
  const label = "whitespace-nowrap opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100";

  return (
    <>
      <aside
        aria-label="Sidebar"
        className="group peer fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col overflow-hidden border-r border-border bg-background px-3 pb-5 pt-5 transition-[width,box-shadow] duration-200 ease-out hover:w-[248px] hover:shadow-[24px_0_48px_rgba(0,0,0,.45)] hover:delay-150 focus-within:w-[248px] lg:flex"
      >
        <Link href="/home" aria-label="This or That home" className="mb-5 flex h-12 items-center gap-2.5 px-[10px]">
          <span className="shrink-0">
            <LogoMark size={28} />
          </span>
          <span className={label}>
            <Wordmark size={19} />
          </span>
        </Link>
        <nav className="flex flex-col gap-1.5" aria-label="Main">
          {LINKS.map(({ href, label: text, icon, tour }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                data-tour={tour}
                aria-label={text}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative flex h-12 items-center gap-3.5 rounded-[14px] px-3 text-[16px] transition-colors",
                  active ? "bg-surface-raised font-semibold text-text-primary" : "text-text-secondary hover:bg-surface hover:text-text-primary"
                )}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={active ? 2 : 1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                  className="shrink-0"
                >
                  {PATHS[icon]}
                </svg>
                <span className={label}>{text}</span>
                {href === "/notifications" && unreadCount > 0 && (
                  <span className="absolute left-[30px] top-[7px] min-w-4 rounded-full bg-accent-fill px-1 text-center font-mono text-[11px] font-semibold leading-4 text-white group-hover:static group-hover:ml-auto group-hover:min-w-5 group-hover:leading-5 group-focus-within:static group-focus-within:ml-auto">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <Link
          href="/create"
          data-tour="tab-create"
          aria-label="New poll"
          className="mt-4 flex h-12 shrink-0 items-center gap-2 overflow-hidden rounded-full bg-accent-fill px-3 text-[16px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
            <path d="M12 5v14M5 12h14" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <span className={label}>New poll</span>
        </Link>
        {username && (
          <Link
            href="/profile"
            data-tour="tab-profile"
            aria-label="Your profile"
            className={clsx(
              "mt-auto flex items-center gap-3 rounded-[14px] px-[6px] py-2 transition-colors",
              pathname.startsWith("/profile") ? "bg-surface-raised" : "hover:bg-surface"
            )}
          >
            <span className="shrink-0">
              <Avatar src={avatarUrl} name={username} size={36} />
            </span>
            <span className={clsx("min-w-0", label)}>
              <span className="block truncate text-[15px] font-semibold text-text-primary">@{username}</span>
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">Your card</span>
            </span>
          </Link>
        )}
      </aside>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 left-[248px] z-[35] hidden bg-black/35 opacity-0 transition-opacity duration-200 peer-hover:opacity-100 peer-hover:delay-150 peer-focus-within:opacity-100 lg:block"
      />
    </>
  );
}
