"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { LogoMark, Wordmark } from "@/components/brand/Logo";

const LINKS = [
  { href: "/home", label: "Home", tour: "tab-home" },
  { href: "/discover", label: "Discover", tour: "tab-discover" },
  { href: "/play", label: "Play", tour: "tab-play" },
  { href: "/notifications", label: "Activity", tour: "tab-notifications" },
  { href: "/groups", label: "Groups" },
  { href: "/saved", label: "Saved" },
];

export const SIDEBAR_WIDTH = 248;

// Desktop (lg+) replacement for the island nav, per Inner Pages desktop:
// logo, plain text destinations with a soft active pill, "New poll", and
// your card at the foot.
export function DesktopSidebar({
  unreadCount = 0,
  avatarUrl,
  username,
}: {
  unreadCount?: number;
  avatarUrl: string | null;
  username: string;
}) {
  const pathname = usePathname() ?? "";
  const profileActive = pathname.startsWith("/profile");

  return (
    <aside
      className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-border bg-background px-4 pb-5 pt-6 lg:flex"
      aria-label="Sidebar"
    >
      <Link href="/home" aria-label="This or That home" className="mb-8 flex items-center gap-2 px-3">
        <LogoMark size={24} />
        <Wordmark size={19} />
      </Link>
      <nav className="flex flex-col gap-0.5" aria-label="Main">
        {LINKS.map(({ href, label, tour }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              data-tour={tour}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "flex h-10 items-center justify-between rounded-xl px-3 text-[14px] transition-colors",
                active
                  ? "bg-surface-2 font-semibold text-text-primary"
                  : "text-text-secondary hover:bg-surface hover:text-text-primary"
              )}
            >
              {label}
              {href === "/notifications" && unreadCount > 0 && (
                <span className="rounded-full bg-accent px-1.5 font-mono text-[10px] font-semibold leading-[18px] text-white">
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
        className="mt-6 flex h-11 items-center justify-center gap-2 rounded-full bg-accent text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M12 5v14M5 12h14" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
        New poll
      </Link>
      {username && (
        <Link
          href="/profile"
          data-tour="tab-profile"
          className={clsx(
            "mt-auto flex items-center gap-3 rounded-xl px-2 py-2 transition-colors",
            profileActive ? "bg-surface-2" : "hover:bg-surface"
          )}
        >
          <Avatar src={avatarUrl} name={username} size={32} />
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-semibold text-text-primary">@{username}</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-text-muted">Your card</span>
          </span>
        </Link>
      )}
    </aside>
  );
}
