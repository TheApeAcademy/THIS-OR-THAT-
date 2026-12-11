"use client";

import { useSyncExternalStore } from "react";

// True at the desktop breakpoint (Tailwind lg, 1024px). Server renders and the
// first client paint say false, so the phone layout is the safe default.
const QUERY = "(min-width: 1024px)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function useIsDesktop() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false
  );
}
