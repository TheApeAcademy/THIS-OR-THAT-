"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// Desktop v2 (design, section 03): photos keep their shape. Every option in a
// poll gets the same frame (fair), and a photo that doesn't suit its frame is
// shown whole on a blur of itself (faithful). Ratios are measured once per URL
// in the browser and shared, so a poll can pick its layout from both photos.

const ratios = new Map<string, number>();
const listeners = new Set<() => void>();
const pending = new Set<string>();

function notify() {
  for (const l of listeners) l();
}

export function rememberRatio(url: string, w: number, h: number) {
  if (!w || !h || ratios.get(url) === w / h) return;
  ratios.set(url, w / h);
  notify();
}

function measure(url: string) {
  if (ratios.has(url) || pending.has(url) || typeof window === "undefined") return;
  pending.add(url);
  const img = new window.Image();
  img.onload = () => {
    pending.delete(url);
    rememberRatio(url, img.naturalWidth, img.naturalHeight);
  };
  img.onerror = () => pending.delete(url);
  img.src = url;
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Width / height for each URL once known; undefined while loading. */
export function useImageRatios(urls: (string | null | undefined)[]): (number | undefined)[] {
  const key = urls.join("|");
  useEffect(() => {
    for (const u of urls) if (u) measure(u);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const snap = useSyncExternalStore(
    subscribe,
    () => urls.map((u) => (u ? ratios.get(u) ?? "" : "")).join("|"),
    () => ""
  );
  return snap.split("|").map((v) => (v ? Number(v) : undefined));
}

export type Shape = "landscape" | "portrait" | "square";
export function shapeOf(r: number | undefined): Shape | undefined {
  if (r === undefined) return undefined;
  if (r >= 1.15) return "landscape";
  if (r <= 0.87) return "portrait";
  return "square";
}

/** True when cropping to the frame would lose more than about a quarter of the photo. */
export function needsContain(imageRatio: number | undefined, frameRatio: number | undefined): boolean {
  if (!imageRatio || !frameRatio) return false;
  return Math.max(imageRatio / frameRatio, frameRatio / imageRatio) > 1.3;
}

export function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return match;
}

export const useIsDesktop = () => useMediaQuery("(min-width: 1024px)");
