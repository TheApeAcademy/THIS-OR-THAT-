import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { toComparisonCardData, type RawComparisonWithOptions } from "@/lib/comparisons";
import { LogoMark, Wordmark } from "@/components/brand/Logo";
import { PollTitle } from "@/components/poll/PollTitle";
import { TrendTile } from "@/components/discover/DiscoverTiles";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "This or That · Every choice tells a story",
  description:
    "Vote between two options. Every vote builds your Preference DNA: a profile of what you actually choose, not what you say you like.",
};

const CARD_FIELDS =
  "id, prompt, view_count, expires_at, is_sponsored, sponsor_label, category:categories(label), comparison_hashtags(hashtags(tag)), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count, statement)";

const STEPS = [
  { n: "01", kicker: "Vote", title: "Pick a side", body: "Two options, one tap. See the live split the moment you vote." },
  { n: "02", kicker: "Learn", title: "Get your DNA", body: "Your votes add up to a profile of your real tastes, and an archetype that fits." },
  { n: "03", kicker: "Compare", title: "Find your people", body: "Share your card or compare with a friend to see where you match." },
];

// The signed-out front door. Signed-in visitors go straight to their feed.
export default async function RootPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/home");

  const { data: raw } = await supabase
    .from("comparisons")
    .select(CARD_FIELDS)
    .eq("status", "active")
    .is("expires_at", null)
    .order("vote_count", { ascending: false })
    .limit(12)
    .returns<RawComparisonWithOptions[]>();
  const polls = (raw ?? [])
    .map((c) => toComparisonCardData(c, null))
    .filter((c) => c !== null)
    .filter((c) => c.options.length === 2);

  const hero = polls[0];
  const live = polls.slice(1, 4);
  const heroTotal = hero ? hero.options[0].voteCount + hero.options[1].voteCount : 0;
  const heroPct = (n: number) => (heroTotal ? Math.round((n / heroTotal) * 100) : 50);
  // If the live poll can't load, show a clearly-sample split rather than a hole.
  const heroView = hero
    ? {
        href: `/d/${hero.id}`,
        title: hero.prompt || `${hero.options[0].label} or ${hero.options[1].label}?`,
        meta: `${heroTotal.toLocaleString()} ${heroTotal === 1 ? "vote" : "votes"} · live`,
        sides: hero.options.map((o) => ({ id: o.id, label: o.label, pct: heroPct(o.voteCount) })),
      }
    : {
        href: "/signup",
        title: "Text or call?",
        meta: "Sample",
        sides: [
          { id: "a", label: "Text", pct: 38 },
          { id: "b", label: "Call", pct: 62 },
        ],
      };
  const weeklyVotes = polls.reduce((s, c) => s + c.options.reduce((t, o) => t + o.voteCount, 0), 0);

  const primary =
    "tap-scale inline-flex h-12 items-center justify-center rounded-full bg-accent-fill px-6 text-[15px] font-semibold text-white";
  const secondary =
    "tap-scale inline-flex h-12 items-center justify-center rounded-full border border-border-strong px-6 text-[15px] font-medium text-text-primary";
  const kicker = "font-mono text-[11px] uppercase tracking-[0.14em]";

  return (
    <div className="min-h-[100dvh] bg-background" style={{ paddingTop: "var(--safe-top)" }}>
      <div className="mx-auto max-w-6xl px-5 md:px-10">
        <header className="flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <LogoMark size={24} />
            <Wordmark size={17} className="hidden sm:inline" />
          </Link>
          <nav className="flex items-center gap-1 text-[13px] text-text-secondary">
            <Link href="/explore" className="hidden px-3 py-2 md:inline">
              Explore
            </Link>
            <Link href="/login" className="px-3 py-2">
              Sign in
            </Link>
            <Link href="/signup" className="hidden rounded-full bg-this px-4 py-2 font-semibold text-this-contrast sm:inline">
              Start voting
            </Link>
          </nav>
        </header>

        <section className="grid items-center gap-10 pb-14 pt-8 md:grid-cols-[1.1fr_1fr] md:pt-16">
          <div>
            {weeklyVotes > 0 && <p className={`${kicker} text-text-muted`}>{weeklyVotes.toLocaleString()} {weeklyVotes === 1 ? "vote" : "votes"} cast and counting</p>}
            <h1 className="mt-4 text-[48px] font-semibold leading-[0.95] tracking-[-0.045em] text-text-primary md:text-[76px]">
              Every choice
              <br />
              <span className="font-serif font-normal italic text-accent">tells a story.</span>
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-text-secondary md:text-[17px]">
              Vote between two options. Every vote builds your Preference DNA: a profile of what you actually choose, not what
              you say you like.
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Link href="/signup" className={primary}>
                Start voting · it&apos;s free
              </Link>
              <Link href="/explore" className={secondary}>
                Browse live polls
              </Link>
            </div>
          </div>

          <Link href={heroView.href} className="block">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <PollTitle text={heroView.title} size={20} />
              <span className={`${kicker} shrink-0 text-text-muted`}>{heroView.meta}</span>
            </div>
            <div className="flex h-[300px] gap-1.5 md:h-[380px]">
              {heroView.sides.map((o, i) => (
                <div
                  key={o.id}
                  style={{ flex: Math.max(0.42, o.pct / 50) }}
                  className={`relative flex min-w-0 flex-col justify-between overflow-hidden p-4 ${
                    i === 0
                      ? "rounded-[28px_8px_8px_28px] bg-this text-this-contrast"
                      : "items-end rounded-[8px_28px_28px_8px] bg-accent-fill text-right text-white"
                  }`}
                >
                  <span className={`${kicker} opacity-50`}>{i === 0 ? "This" : "That"}</span>
                  <span>
                    <span className="font-display-tight block text-[48px] font-semibold leading-none md:text-[60px]">
                      {o.pct}
                      <span className="text-[20px]">%</span>
                    </span>
                    <span className="mt-1 block truncate text-[16px] font-medium">{o.label}</span>
                  </span>
                </div>
              ))}
            </div>
          </Link>
        </section>

        <section className="grid gap-0 border-t border-border md:grid-cols-3 md:gap-8">
          {STEPS.map((s) => (
            <div key={s.n} className="border-b border-border py-6 md:border-b-0 md:py-10">
              <p className={`${kicker} text-accent`}>
                {s.n} · {s.kicker}
              </p>
              <p className="mt-2 text-[20px] font-semibold tracking-[-0.02em] text-text-primary">{s.title}</p>
              <p className="mt-1.5 max-w-xs text-[14px] leading-relaxed text-text-secondary">{s.body}</p>
            </div>
          ))}
        </section>

        <section className="grid items-center gap-10 py-14 md:grid-cols-2 md:py-20">
          <div className="mx-auto w-full max-w-[340px] rounded-[24px] bg-[#f4f4f6] p-6 text-[#0b0b0d] shadow-[0_30px_80px_-20px_rgba(47,123,255,0.45)]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8a8a94]">Preference DNA · Sample</span>
              <span className="flex" aria-hidden>
                <span className="h-4 w-2 rounded-l-full bg-[#0b0b0d]" />
                <span className="ml-0.5 h-4 w-2 rounded-r-full bg-[#2f7bff]" />
              </span>
            </div>
            <p className="mt-6 text-[32px] font-semibold leading-[0.95] tracking-[-0.035em]">
              The Night
              <br />
              <span className="font-serif font-normal italic">Romantic</span>
            </p>
            <p className="mt-3 text-[12px] leading-relaxed text-[#5b5b66]">
              Picks the late flight, the handwritten note, and the second dessert. Sides with the minority 41% of the time.
            </p>
            <div className="mt-5 flex gap-1">
              <span className="h-1 flex-[34] rounded-full bg-[#0b0b0d]" />
              <span className="h-1 flex-[27] rounded-full bg-[#2f7bff]" />
              <span className="h-1 flex-[21] rounded-full bg-[#8a8a94]" />
              <span className="h-1 flex-[18] rounded-full bg-[#d6d6dc]" />
            </div>
            <div className="mt-2 flex justify-between font-mono text-[11px] uppercase tracking-[0.08em] text-[#8a8a94]">
              <span>Food</span>
              <span>Lifestyle</span>
              <span>Tech</span>
              <span>Travel</span>
            </div>
          </div>
          <div>
            <p className={`${kicker} text-text-muted`}>Your card</p>
            <h2 className="mt-3 text-[36px] font-semibold leading-[1] tracking-[-0.04em] text-text-primary md:text-[48px]">
              Share who you are,
              <br />
              <span className="font-serif font-normal italic text-accent">without saying a word.</span>
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-text-secondary">
              Your card updates as you vote. Post it, or send a friend a compare link to see where you agree and where you never
              will.
            </p>
          </div>
        </section>

        {live.length > 0 && (
          <section className="pb-14">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-[26px] font-semibold tracking-[-0.03em] text-text-primary">Live right now</h2>
              <Link href="/explore" className="text-[13px] text-text-secondary">
                See all polls →
              </Link>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {live.map((c) => (
                <TrendTile key={c.id} c={c} hrefBase="/d" />
              ))}
            </div>
          </section>
        )}

        <section className="border-t border-border py-16 text-center md:py-24">
          <p className="text-[48px] font-semibold leading-none tracking-[-0.045em] text-text-primary md:text-[72px]">
            This <span className="font-serif font-normal italic text-text-secondary">or</span> That?
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2.5">
            <Link href="/signup" className={primary}>
              Create your free account
            </Link>
            <Link href="/explore" className={secondary}>
              Look around first
            </Link>
          </div>
        </section>

        <footer
          className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-6 text-[12px] text-text-muted"
          style={{ paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
        >
          <span>© 2026 This or That</span>
          <span className="flex gap-4">
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/guidelines">Guidelines</Link>
          </span>
        </footer>
      </div>
    </div>
  );
}
