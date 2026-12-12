import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

// S1-Auth (Claude Design redesign): on desktop a split screen, brand panel
// with a sample poll on the left and the form on the right; on phones the
// form alone, as before.
function SamplePoll() {
  return (
    <div className="w-full max-w-[400px] rounded-[20px] border border-border bg-surface p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[15px] font-semibold text-text-primary">
          Beach <span className="serif-or">or</span> mountains?
        </p>
        <span className="flex items-center gap-1.5 font-mono text-[11px] tracking-[0.12em] text-success-text">
          <span className="h-1.5 w-1.5 rounded-full bg-success" />
          LIVE
        </span>
      </div>
      <div className="relative grid h-[150px] grid-cols-2 overflow-hidden rounded-[14px]">
        <div className="flex flex-col justify-between bg-this p-3 text-this-contrast">
          <span className="font-mono text-[11px] tracking-[0.12em] opacity-70">THIS</span>
          <div>
            <p className="font-display text-[30px] font-extrabold leading-none tracking-[-0.04em]">
              38<span className="text-[16px]">%</span>
            </p>
            <p className="mt-1 text-[13px] font-semibold">Beach</p>
          </div>
        </div>
        <div className="flex flex-col items-end justify-between bg-accent-fill p-3 text-white">
          <span className="font-mono text-[11px] tracking-[0.12em] opacity-80">THAT</span>
          <div className="text-right">
            <p className="font-display text-[30px] font-extrabold leading-none tracking-[-0.04em]">
              62<span className="text-[16px]">%</span>
            </p>
            <p className="mt-1 text-[13px] font-semibold">Mountains</p>
          </div>
        </div>
        <span className="serif-or absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-background text-[17px] text-text-primary">
          or
        </span>
      </div>
    </div>
  );
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden border-r border-border px-14 py-12 lg:flex lg:flex-col">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_50%_at_0%_0%,color-mix(in_oklab,var(--accent)_22%,transparent),transparent_70%)]" />
        <Link href="/" aria-label="This or That" className="relative w-fit">
          <Logo size={28} />
        </Link>
        <div className="relative my-auto max-w-[460px]">
          <h2 className="font-display text-[56px] font-extrabold leading-[0.98] tracking-[-0.045em] text-text-primary">
            Every choice
            <br />
            <span className="font-serif text-[60px] font-normal italic tracking-[-0.02em] text-accent">tells a story.</span>
          </h2>
          <p className="mt-5 max-w-[400px] text-[16px] leading-relaxed text-text-secondary">
            Vote between two options. Every vote builds your Preference DNA: what you actually choose, not what you say you like.
          </p>
          <div className="mt-8">
            <SamplePoll />
          </div>
        </div>
      </aside>
      <div
        className="flex min-h-[100dvh] flex-col px-6 lg:justify-center"
        style={{ paddingTop: "calc(var(--safe-top) + 56px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
      >
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col lg:flex-none">
          <Link href="/" aria-label="This or That" className="mb-7 w-fit lg:hidden">
            <Logo size={26} />
          </Link>
          {children}
        </div>
      </div>
    </div>
  );
}
