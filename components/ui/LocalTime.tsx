"use client";

import { useSyncExternalStore } from "react";

// Shows a timestamp in the viewer's own timezone. Server components render
// in UTC, so they hand the ISO string here; the server pass prints nothing
// and the browser fills it in.

const noop = () => () => {};

export function LocalTime({ iso, options }: { iso: string; options?: Intl.DateTimeFormatOptions }) {
  const text = useSyncExternalStore(
    noop,
    () => new Date(iso).toLocaleString(undefined, options),
    () => ""
  );
  return <time dateTime={iso}>{text}</time>;
}
