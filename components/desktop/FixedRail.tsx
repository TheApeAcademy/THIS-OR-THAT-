"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

// Desktop v2.1: the right rail never scrolls. Cards that don't fully fit
// the screen are left out (never cut in half), and a wheel or trackpad over
// the rail scrolls the feed instead (the element marked data-feed-scroll,
// or the page when there isn't one).
export function FixedRail({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = box.current;
    const inner = el?.firstElementChild as HTMLElement | null;
    if (!el || !inner) return;
    const fit = () => {
      const items = Array.from(inner.children) as HTMLElement[];
      items.forEach((c) => (c.style.display = ""));
      // The screen is the real limit, whatever height the box was given.
      const limit = Math.min(el.clientHeight, window.innerHeight - el.getBoundingClientRect().top);
      const gap = parseFloat(getComputedStyle(inner).rowGap) || 0;
      let y = parseFloat(getComputedStyle(inner).paddingTop) || 0;
      for (const c of items) {
        const h = c.offsetHeight;
        if (y + h > limit) c.style.display = "none";
        else y += h + gap;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <div
      ref={box}
      className="max-h-[100dvh] overflow-hidden"
      onWheel={(e) => {
        const feed = document.querySelector<HTMLElement>("[data-feed-scroll]");
        const target =
          feed && feed.scrollHeight > feed.clientHeight ? feed : document.getElementById("app-scroll-container");
        target?.scrollBy({ top: e.deltaY });
      }}
    >
      {children}
    </div>
  );
}
