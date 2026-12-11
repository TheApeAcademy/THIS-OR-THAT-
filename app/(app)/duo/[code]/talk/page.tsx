import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { agreement, loadDuoItems, type DuoState } from "@/lib/duo";
import { DuoThread } from "@/components/duo/DuoThread";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Fight about it", robots: { index: false } };

// Together Mode.dc.html · Fight about it: a private thread for the two of them.
export default async function DuoTalkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/duo/${code}/talk`)}`);
  const { data: invite } = await supabase.rpc("duo_invite", { p_code: code });
  const t = invite?.[0];
  if (!t || !t.is_member) notFound();
  const { data: raw } = await supabase.rpc("duo_state", { p_test: t.test_id });
  const state = raw as unknown as DuoState | null;
  if (!state?.done || !state.partner) redirect(`/duo/${code}`);

  const [items, { data: messages }] = await Promise.all([
    loadDuoItems(supabase, state.comparison_ids),
    supabase.from("duo_messages").select("id, user_id, body, created_at").eq("test_id", state.id).order("created_at").limit(300),
  ]);
  const { clashed } = agreement(state);
  const label = (cid: string, oid: string | undefined) => items.find((i) => i.id === cid)?.options.find((o) => o.id === oid)?.label ?? "";
  const clashes = clashed.slice(0, 3).map((cid) => ({
    prompt: items.find((i) => i.id === cid)?.prompt ?? "",
    mine: label(cid, state.my_answers[cid]),
    theirs: label(cid, state.partner_answers?.[cid]),
  }));

  return <DuoThread code={code} testId={state.id} me={state.me} partner={state.partner} clashes={clashes} initial={messages ?? []} />;
}
