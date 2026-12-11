import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_URL } from "@/lib/siteUrl";
import { createClient } from "@/lib/supabase/server";
import { loadDuoItems, type DuoState } from "@/lib/duo";
import { DuoInviteCard } from "@/components/duo/DuoInviteCard";
import { DuoRoom } from "@/components/duo/DuoRoom";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("duo_invite", { p_code: code });
  const t = data?.[0];
  if (!t) return { title: "Duo test" };
  const title = `@${t.creator_username} sent you a Duo test`;
  const description = `${t.pack_name} pack · 10 debates · answer blind. How in sync are you, really?`;
  return { title, description, openGraph: { title, description }, robots: { index: false } };
}

export default async function DuoTestPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[a-z0-9]{6,12}$/.test(code)) notFound();
  const supabase = await createClient();
  const [{ data: invite }, { data: auth }] = await Promise.all([
    supabase.rpc("duo_invite", { p_code: code }),
    supabase.auth.getUser(),
  ]);
  const t = invite?.[0];
  if (!t) notFound();

  if (!auth.user || !t.is_member) {
    return (
      <DuoInviteCard
        code={code}
        packName={t.pack_name}
        pack={t.pack}
        creator={{ username: t.creator_username, avatar: t.creator_avatar }}
        signedIn={!!auth.user}
        full={t.has_partner}
        expired={t.expired}
      />
    );
  }

  const { data: raw } = await supabase.rpc("duo_state", { p_test: t.test_id });
  if (!raw) notFound();
  const state = raw as unknown as DuoState;
  const items = await loadDuoItems(supabase, state.comparison_ids);
  return <DuoRoom initial={state} items={items} siteUrl={SITE_URL} />;
}
