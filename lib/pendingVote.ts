// A side picked while signed out, on a shared debate. Saved in the browser
// so it survives sign-up, onboarding and even the confirm-email round trip,
// then cast once by PendingVoteRunner the first time the app loads signed in.

const KEY = "tot:pending-vote";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface PendingVote {
  comparisonId: string;
  optionId: string;
  label: string;
  at: number;
}

export function savePendingVote(v: Omit<PendingVote, "at">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...v, at: Date.now() }));
  } catch {}
}

export function takePendingVote(): PendingVote | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    localStorage.removeItem(KEY);
    const v = JSON.parse(raw) as PendingVote;
    if (!v?.comparisonId || !v?.optionId || Date.now() - v.at > MAX_AGE_MS) return null;
    return v;
  } catch {
    return null;
  }
}
