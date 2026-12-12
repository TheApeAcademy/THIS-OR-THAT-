import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/ui/Avatar";
import { DnaCompareRows } from "@/components/DnaCompareRows";
import { PublicTopBar } from "@/components/PublicTopBar";
import { InstallPrompt } from "@/components/InstallPrompt";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface CompareResult {
  shared_comparisons: number;
  agreed: number;
  compatibility_pct: number | null;
  agreements: { comparison_id: string; option_label: string }[];
  differences: { comparison_id: string; user_a_label: string; user_b_label: string }[];
}

interface DnaCompareResult {
  dna_similarity_pct: number | null;
  top_shared_categories: { slug: string; label: string; emoji: string | null; pct_a: number; pct_b: number }[];
}

const getCompareData = cache(async (userA: string, userB: string) => {
  const supabase = await createClient();

  const [{ data: profileA }, { data: profileB }] = await Promise.all([
    supabase.from("profiles").select("id, username, avatar_url, profile_photo_url").eq("username", userA).single(),
    supabase.from("profiles").select("id, username, avatar_url, profile_photo_url").eq("username", userB).single(),
  ]);

  if (!profileA || !profileB) return null;

  const [{ data: result }, { data: dnaResult }] = await Promise.all([
    supabase.rpc("compare_users", { user_a: profileA.id, user_b: profileB.id }),
    supabase.rpc("compare_dna", { user_a: profileA.id, user_b: profileB.id }),
  ]);

  return {
    profileA,
    profileB,
    compare: (result as unknown as CompareResult) ?? null,
    dna: (dnaResult as unknown as DnaCompareResult) ?? null,
  };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ userA: string; userB: string }>;
}): Promise<Metadata> {
  const { userA, userB } = await params;
  const data = await getCompareData(userA, userB);
  if (!data) return { title: "Compare · This or That" };

  const pct = data.compare?.compatibility_pct;
  const dnaPct = data.dna?.dna_similarity_pct;
  const title =
    pct !== null && pct !== undefined
      ? `@${userA} × @${userB} are ${pct}% compatible · This or That`
      : `@${userA} × @${userB} · This or That`;
  const description =
    pct !== null && pct !== undefined
      ? `See where @${userA} and @${userB} agree and disagree on This or That.${
          dnaPct !== null && dnaPct !== undefined ? ` Interest overlap: ${dnaPct}%.` : ""
        }`
      : `Compare preferences between @${userA} and @${userB} on This or That.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/compare/${userA}/${userB}`,
      images: [`/compare/${userA}/${userB}/opengraph-image`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/compare/${userA}/${userB}/opengraph-image`],
    },
  };
}

export default async function ComparePage({
  params,
}: {
  params: Promise<{ userA: string; userB: string }>;
}) {
  const { userA, userB } = await params;
  const [data, { data: { user } }] = await Promise.all([
    getCompareData(userA, userB),
    (await createClient()).auth.getUser(),
  ]);
  if (!data) notFound();

  const { profileA, profileB, compare, dna } = data;

  const label = "font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted";

  return (
    <div
      className="mx-auto max-w-md space-y-6 px-4 md:max-w-4xl"
      style={{ paddingTop: user ? "calc(var(--safe-top) + 16px)" : "var(--safe-top)", paddingBottom: "calc(var(--safe-bottom) + 96px)" }}
    >
      {!user && <PublicTopBar next={`/compare/${userA}/${userB}`} />}

      <div className="md:grid md:grid-cols-[1fr_1.1fr] md:gap-10">
        <div className="space-y-5">
          <div className="flex h-[170px] gap-1.5 md:h-[240px]">
            {[profileA, profileB].map((p, i) => (
              <div
                key={p.id}
                className={`flex min-w-0 flex-1 flex-col justify-between p-3.5 ${
                  i === 0
                    ? "rounded-[24px_8px_8px_24px] bg-this text-this-contrast"
                    : "items-end rounded-[8px_24px_24px_8px] bg-accent-fill text-right text-white"
                }`}
              >
                <Avatar name={p.username} src={p.profile_photo_url ?? p.avatar_url} size={32} />
                <p className="w-full truncate text-[15px] font-semibold">@{p.username}</p>
              </div>
            ))}
          </div>

          {compare && (
            <div className="flex gap-8">
              <div>
                <p className="font-display-tight text-[52px] font-semibold leading-none text-text-primary">
                  {compare.compatibility_pct !== null ? `${compare.compatibility_pct}%` : "-"}
                </p>
                <p className={`${label} mt-1.5`}>Vote agreement · {compare.shared_comparisons} shared</p>
              </div>
              {dna && (
                <div>
                  <p className="font-display-tight text-[52px] font-semibold leading-none text-text-muted">
                    {dna.dna_similarity_pct !== null ? `${dna.dna_similarity_pct}%` : "-"}
                  </p>
                  <p className={`${label} mt-1.5`}>Interest overlap</p>
                </div>
              )}
            </div>
          )}
          {compare && compare.compatibility_pct === null && (
            <p className="text-[13px] text-text-secondary">No polls in common yet - vote on a few of the same ones.</p>
          )}
        </div>

        {!compare ? (
          <p className="py-8 text-center text-sm text-text-secondary">
            Couldn&rsquo;t load this comparison right now. Try again in a moment.
          </p>
        ) : (
          <div className="mt-6 space-y-6 md:mt-0">
            {dna && dna.top_shared_categories.length > 0 && (
              <section>
                <p className={`${label} mb-2`}>Where your interests overlap</p>
                <DnaCompareRows rows={dna.top_shared_categories} labelA={userA} labelB={userB} />
              </section>
            )}

            {compare.agreements.length > 0 && (
              <section>
                <p className={`${label} mb-2`}>You both prefer</p>
                <div className="flex flex-wrap gap-1.5">
                  {compare.agreements.map((a) => (
                    <span key={a.comparison_id} className="rounded-full border border-border px-3 py-1 text-[13px] text-text-primary">
                      {a.option_label}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {compare.differences.length > 0 && (
              <section>
                <p className={label}>You disagree on</p>
                {compare.differences.map((d) => (
                  <div key={d.comparison_id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border py-3 text-[14px]">
                    <span className="truncate font-medium text-text-primary">{d.user_a_label}</span>
                    <span className="font-serif text-[14px] italic text-text-muted">vs</span>
                    <span className="truncate text-right font-medium text-accent">{d.user_b_label}</span>
                  </div>
                ))}
              </section>
            )}
          </div>
        )}
      </div>

      {!user && (
        <div
          className="fixed inset-x-0 z-30 mx-auto flex max-w-md items-center gap-3 rounded-[20px] border border-border bg-surface px-4 py-3"
          style={{ bottom: "calc(var(--safe-bottom) + 12px)", width: "calc(100% - 24px)" }}
        >
          <p className="min-w-0 flex-1 text-[13px] text-text-secondary">
            How do you match with <span className="font-semibold text-text-primary">@{userA}</span>?
          </p>
          <Link
            href="/signup?next=%2Fprofile%2Fconnections"
            className="tap-scale shrink-0 rounded-full bg-accent-fill px-4 py-2 text-[13px] font-semibold text-white"
          >
            Compare me
          </Link>
        </div>
      )}
      {!user && <InstallPrompt bottomOffset={88} />}
    </div>
  );
}
