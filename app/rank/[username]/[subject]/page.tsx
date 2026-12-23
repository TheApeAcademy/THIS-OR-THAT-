import Link from "next/link";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { LogoMark } from "@/components/brand/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { PLAY_SUBJECTS } from "@/lib/playFeed";
import { generateQrDataUrl } from "@/lib/qr";

export const dynamic = "force-dynamic";

interface RankResult {
  rank_position: number;
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  correct: number;
  total: number;
}

const getRankData = cache(async (username: string, subject: string) => {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, avatar_url, profile_photo_url, display_name")
    .eq("username", username)
    .single();
  if (!profile) return null;

  const p_subject = subject === "all" ? null : subject;
  const { data: rows } = await supabase.rpc("get_user_rank", {
    p_user_id: profile.id,
    p_subject: p_subject ?? undefined,
  });
  const result = (rows?.[0] as RankResult | undefined) ?? null;
  return { profile, subject: p_subject, result };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string; subject: string }>;
}): Promise<Metadata> {
  const { username, subject } = await params;
  const data = await getRankData(username, subject);
  if (!data) return { title: "Rank · This or That" };

  const subjectMeta = PLAY_SUBJECTS.find((s) => s.slug === data.subject);
  const subjectLabel = data.subject ? subjectMeta?.label ?? data.subject : "Overall";
  const title = data.result
    ? `@${username} is #${data.result.rank_position} in ${subjectLabel} trivia · This or That`
    : `@${username}'s ${subjectLabel} trivia rank · This or That`;
  const description = data.result
    ? `${data.result.correct}/${data.result.total} correct - see the full leaderboard on This or That.`
    : `@${username} hasn't played ${subjectLabel} trivia yet.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/rank/${username}/${subject}`,
      images: [`/rank/${username}/${subject}/opengraph-image`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/rank/${username}/${subject}/opengraph-image`],
    },
  };
}

export default async function RankPage({
  params,
}: {
  params: Promise<{ username: string; subject: string }>;
}) {
  const { username, subject } = await params;
  const data = await getRankData(username, subject);
  if (!data) notFound();

  const hdrs = await headers();
  const host = hdrs.get("host");
  const protocol = host?.startsWith("localhost") || host?.startsWith("127.0.0.1") ? "http" : "https";
  const shareUrl = host ? `${protocol}://${host}/rank/${username}/${subject}` : null;
  const qrDataUrl = shareUrl ? await generateQrDataUrl(shareUrl) : null;
  const subjectMeta = PLAY_SUBJECTS.find((s) => s.slug === data.subject);

  return (
    <div
      className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-5"
      style={{ paddingTop: "calc(var(--safe-top) + 16px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
    >
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="This or That">
          <LogoMark size={24} />
        </Link>
        <Link href="/play" className="rounded-full bg-this px-3.5 py-1.5 text-[13px] font-semibold text-this-contrast">
          Play now
        </Link>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <Avatar name={data.profile.username} src={data.profile.profile_photo_url ?? data.profile.avatar_url} size={56} />
        <p className="mt-1 text-[16px] font-semibold text-text-primary">@{data.profile.username}</p>
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
          {subjectMeta ? subjectMeta.label : "Overall"} trivia
        </p>

        {data.result ? (
          <>
            <p className="font-display-tight mt-4 text-[120px] font-semibold leading-none text-text-primary">
              #{data.result.rank_position}
            </p>
            <p className="text-[14px] text-text-secondary">
              {data.result.correct.toLocaleString("en")} / {data.result.total.toLocaleString("en")} correct
            </p>
          </>
        ) : (
          <p className="py-8 text-[14px] text-text-secondary">No rank yet - play a few rounds first.</p>
        )}

        {qrDataUrl && (
          <div className="mt-8 flex flex-col items-center gap-2">
            <span className="rounded-[20px] bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt="QR code to this rank" width={132} height={132} />
            </span>
            <p className="text-[12px] text-text-muted">Scan to challenge this score</p>
          </div>
        )}
      </div>
    </div>
  );
}
