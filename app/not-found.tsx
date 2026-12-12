import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

// States.dc.html 404: "This page or that one?" - the two ways out are the
// two halves of a split.
export default function NotFound() {
  return (
    <div
      className="mx-auto flex min-h-[100dvh] max-w-5xl flex-col px-6"
      style={{ paddingTop: "calc(var(--safe-top) + 24px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
    >
      <Link href="/" aria-label="This or That" className="w-fit">
        <Logo size={24} />
      </Link>
      <div className="flex flex-1 flex-col justify-center gap-10 py-10 md:flex-row md:items-center md:justify-between">
        <div className="max-w-md">
          <p className="label-mono text-text-muted">Error 404</p>
          <h1 className="mt-4 text-[52px] font-semibold leading-[0.95] tracking-[-0.045em] text-text-primary md:text-[72px]">
            This page <span className="serif-or">or</span> that one?
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-text-secondary">
            The link is broken, or the poll was removed. Pick where to go instead.
          </p>
        </div>
        <div className="flex h-[260px] gap-1 md:h-[360px] md:w-[460px]">
          <Link
            href="/home"
            className="tap-scale flex flex-1 flex-col justify-between rounded-l-[28px] rounded-r-lg bg-this p-5 text-this-contrast"
          >
            <span className="label-mono opacity-70">This</span>
            <span className="text-2xl font-semibold leading-tight tracking-tight">Back to the feed</span>
          </Link>
          <Link
            href="/explore"
            className="tap-scale flex flex-1 flex-col items-end justify-between rounded-l-lg rounded-r-[28px] bg-accent-fill p-5 text-right text-white"
          >
            <span className="label-mono opacity-80">That</span>
            <span className="text-2xl font-semibold leading-tight tracking-tight">Explore trending</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
