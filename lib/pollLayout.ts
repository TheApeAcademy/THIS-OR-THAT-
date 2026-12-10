export type PollLayout = "auto" | "grid" | "mosaic" | "carousel" | "bars";
export const POLL_LAYOUTS: PollLayout[] = ["auto", "grid", "mosaic", "carousel", "bars"];
export function toPollLayout(v: string | null | undefined): PollLayout {
  return POLL_LAYOUTS.includes(v as PollLayout) ? (v as PollLayout) : "auto";
}
