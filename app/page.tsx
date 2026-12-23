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
  { n: "01", kicker: "Vote", title: "Pick a side", body: "Two options, one tap. No essays, no overthinking." },
  { n: "02", kicker: "Learn", title: "See the split", body: "Results stay hidden until you vote, then the crowd shows up." },
  { n: "03", kicker: "Compare", title: "Get your DNA", body: "Every vote shapes a card of what you actually choose." },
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
        meta: `${heroTotal.toLocaleString("en")} ${heroTotal === 1 ? "vote" : "votes"} · live`,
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
          <Link href="/" aria-label="This or That" className="flex items-center gap-2">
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
            {weeklyVotes > 0 && <p className={`${kicker} text-text-muted`}>{weeklyVotes.toLocaleString("en")} {weeklyVotes === 1 ? "vote" : "votes"} cast and counting</p>}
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
            <div className="relative grid h-[300px] grid-cols-2 overflow-hidden rounded-[24px] md:h-[380px]">
              {heroView.sides.map((o, i) => (
                <div
                  key={o.id}
                  className={`relative flex min-w-0 flex-col justify-between overflow-hidden p-4 ${
                    i === 0 ? "bg-this text-this-contrast" : "items-end bg-accent-fill text-right text-white"
                  }`}
                >
                  <span className={`${kicker} opacity-90`}>{i === 0 ? "This" : "That"}</span>
                  <span>
                    <span className="font-display-tight block text-[48px] font-semibold leading-none md:text-[60px]">
                      {o.pct}
                      <span className="text-[20px]">%</span>
                    </span>
                    <span className="mt-1 block truncate text-[16px] font-medium">{o.label}</span>
                  </span>
                </div>
              ))}
              <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-background font-serif text-[20px] italic text-text-primary">
                or
              </span>
            </div>
          </Link>
        </section>

        {live.length > 0 && (
          <section className="pb-14">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-[26px] font-semibold tracking-[-0.03em] text-text-primary">Live right now</h2>
              <Link href="/explore" className="text-[13px] text-text-secondary">
                See all polls →
              </Link>
            </div>
            <div className="grid gap-2.5 [&>*]:min-w-0 sm:grid-cols-2 md:grid-cols-3">
              {live.map((c) => (
                <TrendTile key={c.id} c={c} hrefBase="/d" />
              ))}
            </div>
          </section>
        )}

        <section className="mb-14 grid items-center gap-10 rounded-[28px] border border-border bg-surface px-6 py-10 md:grid-cols-2 md:px-14 md:py-14">
          <div>
            <p className={`${kicker} text-accent`}>Your card</p>
            <h2 className="mt-3 text-[34px] font-semibold leading-[1] tracking-[-0.04em] text-text-primary md:text-[44px]">
              Share who you are,
              <br />
              <span className="font-serif font-normal italic text-accent">without saying a word.</span>
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-text-secondary">
              Your card updates as you vote. Post it to your story, or send a compare link to see where you and a friend clash.
            </p>
            <Link href="/signup" className={`${primary} mt-6`}>
              Make my card
            </Link>
          </div>
          <div className="mx-auto w-full max-w-[320px] rounded-[22px] border border-border-strong bg-background p-4 shadow-[0_40px_90px_-30px_color-mix(in_oklab,var(--accent)_60%,transparent)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-text-primary">
                this <span className="font-serif font-normal italic text-accent">or</span> that
              </span>
              <span className={`${kicker} text-text-muted`}>Preference DNA · Sample</span>
            </div>
            <div className="relative mt-3 grid h-[190px] grid-cols-2 overflow-hidden rounded-[16px]">
              <div className="bg-this p-3 text-this-contrast">
                <span className={`${kicker} opacity-60`}>This</span>
                <p className="mt-1 font-display text-[28px] font-extrabold leading-none tracking-[-0.04em]">
                  23<span className="text-[14px]">%</span>
                </p>
                <p className="mt-1 text-[12px] font-semibold">Movies</p>
              </div>
              <div className="bg-accent-fill p-3 text-right text-white">
                <span className={`${kicker} opacity-80`}>That</span>
                <p className="mt-1 font-display text-[28px] font-extrabold leading-none tracking-[-0.04em]">
                  14<span className="text-[14px]">%</span>
                </p>
                <p className="mt-1 text-[12px] font-semibold">Cars</p>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/sample-avatar.svg" alt="" className="absolute bottom-1 left-1/2 h-[178px] w-auto -translate-x-1/2" />
            </div>
            <p className="mt-4 font-display text-[30px] font-extrabold leading-none tracking-[-0.04em] text-text-primary">Bankz</p>
            <p className="mt-1 font-serif text-[18px] italic text-accent">The Credits Watcher</p>
            <div className="mt-3 flex gap-1">
              <span className="h-1 flex-[23] rounded-full bg-accent" />
              <span className="h-1 flex-[14] rounded-full bg-text-primary" />
              <span className="h-1 flex-[12] rounded-full bg-chart-3" />
              <span className="h-1 flex-[51] rounded-full bg-surface-2" />
            </div>
            <p className={`${kicker} mt-3 text-text-muted`}>75 votes · 18/24 trivia · 2-day streak</p>
          </div>
        </section>

        <section className="grid gap-8 pb-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n}>
              <p className="font-display text-[40px] font-extrabold leading-none tracking-[-0.04em] text-accent">{s.n}</p>
              <p className="mt-3 text-[20px] font-semibold tracking-[-0.02em] text-text-primary">{s.title}</p>
              <p className="mt-1.5 max-w-xs text-[14px] leading-relaxed text-text-secondary">{s.body}</p>
            </div>
          ))}
        </section>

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
