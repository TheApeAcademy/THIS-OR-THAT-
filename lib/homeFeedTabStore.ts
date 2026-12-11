"use client";

import { useSyncExternalStore } from "react";

// The design puts the For you / Following / Trending switch in the app
// header row, next to the logo - but the feed data lives in HomeFeedTabs.
// This tiny store lets the two talk without lifting state into the layout.
export type HomeFeedTab = "forYou" | "following" | "trending" | "latest";

let current: HomeFeedTab = "forYou";
const listeners = new Set<() => void>();

export function setHomeFeedTab(tab: HomeFeedTab) {
  if (tab === current) return;
  current = tab;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useHomeFeedTab() {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => "forYou" as HomeFeedTab
  );
}

/** Window event the header refresh button fires; the home feed listens. */
export const FEED_REFRESH_EVENT = "tot:feed-refresh";
