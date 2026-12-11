"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { buzz, HAPTIC } from "@/lib/haptics";

type IconProps = { active: boolean };

// Island nav (Feed 2a): home · search · play · bell in one frosted pill,
// the active tab as a solid light circle with a dark glyph, plus a separate
// accent "+" for Create - the one action that isn't a destination.
const TABS: { href: string; label: string; icon: (p: IconProps) => React.JSX.Element }[] = [
  { href: "/home", label: "Home", icon: HomeIcon },
  { href: "/discover", label: "Discover", icon: SearchTabIcon },
  { href: "/play", label: "Play", icon: PlayIcon },
  { href: "/notifications", label: "Activity", icon: NotificationsIcon },
];

export function BottomTabBar({ unreadCount = 0 }: { unreadCount?: number }) {
  const pathname = usePathname();
  const createActive = pathname?.startsWith("/create");

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-30 flex lg:hidden items-center justify-center gap-2.5"
      style={{ bottom: "calc(var(--safe-bottom) + 16px)" }}
    >
      <nav className="island pointer-events-auto flex items-center gap-0.5 rounded-full p-1.5" aria-label="Main">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = !!pathname?.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              data-tour={`tab-${href.slice(1)}`}
              onClick={() => !active && buzz(HAPTIC.tap)}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "tap-scale relative flex h-[46px] w-[46px] items-center justify-center rounded-full transition-colors",
                active && "bg-[var(--island-active)]"
              )}
            >
              <Icon active={active} />
              {href === "/notifications" && unreadCount > 0 && (
                <span
                  className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-accent"
                  style={{ boxShadow: "0 0 0 2px var(--island-bg)" }}
                />
              )}
            </Link>
          );
        })}
      </nav>
      <Link
        href="/create"
        data-tour="tab-create"
        aria-label="Create a poll"
        aria-current={createActive ? "page" : undefined}
        onClick={() => !createActive && buzz(HAPTIC.tap)}
        className="fab tap-scale pointer-events-auto flex h-[60px] w-[60px] items-center justify-center rounded-full"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M12 5v14M5 12h14" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </Link>
    </div>
  );
}

function stroke(active: boolean) {
  return active ? "var(--island-active-icon)" : "var(--icon-muted)";
}

function HomeIcon({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 11.5 12 4l8 7.5M6 10v9a1 1 0 0 0 1 1h4v-5h2v5h4a1 1 0 0 0 1-1v-9"
        stroke={stroke(active)}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SearchTabIcon({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="10.5" cy="10.5" r="6.5" stroke={stroke(active)} strokeWidth="2" />
      <path d="m19.3 19.3-4.4-4.4" stroke={stroke(active)} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function PlayIcon({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M7 4.5v15l13-7.5-13-7.5Z" stroke={stroke(active)} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function NotificationsIcon({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M6 9.5a6 6 0 0 1 12 0c0 3.4 1.1 5 1.8 5.8H4.2C4.9 14.5 6 12.9 6 9.5Z"
        stroke={stroke(active)}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M9.5 18.5a2.5 2.5 0 0 0 5 0" stroke={stroke(active)} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
