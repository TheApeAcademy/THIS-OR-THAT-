"use client";

import { track as vercelTrack } from "@vercel/analytics";

// Product funnel events (onboarding steps, votes, comments, posts, shares).
// Page views are tracked automatically by <Analytics /> in the root layout;
// custom events show up in Vercel's Analytics tab (Events needs a Pro plan -
// on Hobby these calls are simply dropped, never an error).
export function track(event: string, props?: Record<string, string | number | boolean | null>) {
  try {
    vercelTrack(event, props);
  } catch {
    // analytics must never break the app
  }
}
