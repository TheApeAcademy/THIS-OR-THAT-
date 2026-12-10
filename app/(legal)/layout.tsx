import Link from "next/link";
import Image from "next/image";
import { CONTACT_EMAIL, LEGAL_UPDATED } from "@/lib/legal";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mx-auto flex min-h-[100dvh] max-w-2xl flex-col px-5 pb-16"
      style={{ paddingTop: "var(--safe-top)" }}
    >
      <header className="sticky top-0 z-10 -mx-5 flex items-center justify-between bg-background/80 px-5 py-3 backdrop-blur-xl">
        <Link href="/explore" className="flex items-center gap-1.5">
          <Image src="/icons/icon-512.png" alt="" width={22} height={22} className="rounded-[26%]" />
          <span className="text-sm font-semibold tracking-tight text-text-primary">This or That</span>
        </Link>
        <nav className="flex gap-3 text-xs font-semibold text-text-secondary">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/guidelines">Guidelines</Link>
        </nav>
      </header>
      <article className="legal mt-4 text-[15px] leading-relaxed text-text-primary">{children}</article>
      <footer className="mt-10 border-t border-border pt-4 text-xs text-text-secondary">
        Last updated {LEGAL_UPDATED}.{" "}
        {CONTACT_EMAIL ? (
          <>
            Questions? <a className="text-accent" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </>
        ) : (
          <>Questions? Use Report a problem in the app.</>
        )}
      </footer>
    </div>
  );
}
