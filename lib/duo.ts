import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// Duo test (Together Mode.dc.html): two people answer the same 10 debates
// blind, then get one shared result.

export interface DuoPerson {
  id: string;
  username: string;
  avatar: string | null;
}

export interface DuoState {
  id: string;
  code: string;
  pack: string;
  pack_name: string;
  comparison_ids: string[];
  expires_at: string;
  me: DuoPerson;
  partner: DuoPerson | null;
  my_count: number;
  partner_count: number;
  done: boolean;
  my_answers: Record<string, string>;
  partner_answers: Record<string, string> | null;
}

export interface DuoOption {
  id: string;
  label: string;
  image: string | null;
}

export interface DuoItem {
  id: string;
  prompt: string;
  options: DuoOption[];
}

/** Prompts and options only: no counts, the test is blind. */
export async function loadDuoItems(supabase: SupabaseClient<Database>, ids: string[]): Promise<DuoItem[]> {
  if (ids.length === 0) return [];
  const { data } = await supabase
    .from("comparisons")
    .select("id, prompt, comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url)")
    .in("id", ids);
  const byId = new Map(
    (data ?? []).map((c) => [
      c.id,
      {
        id: c.id,
        prompt: c.prompt ?? "",
        options: [...c.comparison_options]
          .sort((a, b) => (a.side ?? "").localeCompare(b.side ?? ""))
          .map((o) => ({ id: o.id, label: o.label, image: o.image_url })),
      },
    ])
  );
  return ids.map((id) => byId.get(id)).filter((x): x is DuoItem => !!x);
}

export const PACK_STYLE: Record<string, string> = {
  couples: "linear-gradient(150deg,#ff5c8a,#8a1f45)",
  besties: "linear-gradient(150deg,#20c2b0,#0c5a52)",
  food: "linear-gradient(150deg,#f2a23a,#7a4410)",
  lagos_london: "linear-gradient(150deg,#8b6cff,#3a2380)",
  random: "linear-gradient(150deg,#3a3a42,#1c1c21)",
  custom: "linear-gradient(150deg,#2f7bff,#173d80)",
};

export function agreement(state: DuoState): { pct: number; matched: string[]; clashed: string[] } {
  const theirs = state.partner_answers ?? {};
  const matched: string[] = [];
  const clashed: string[] = [];
  for (const id of state.comparison_ids) {
    if (!state.my_answers[id] || !theirs[id]) continue;
    (state.my_answers[id] === theirs[id] ? matched : clashed).push(id);
  }
  const total = matched.length + clashed.length;
  return { pct: total ? Math.round((matched.length / total) * 100) : 0, matched, clashed };
}

export function verdict(pct: number): string {
  if (pct >= 90) return "Basically the same person. Suspicious.";
  if (pct >= 70) return "Same brain, a few strong opinions.";
  if (pct >= 50) return "In sync where it counts. Mostly.";
  if (pct >= 30) return "Opposites attract. Allegedly.";
  return "Do you two even know each other?";
}
