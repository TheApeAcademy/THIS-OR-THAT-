import Link from "next/link";
import { CONTACT_EMAIL, LEGAL_UPDATED } from "@/lib/legal";
import { LogoMark, Wordmark } from "@/components/brand/Logo";
import { LegalTabs, LegalToc } from "@/components/legal/LegalChrome";

// One reading layout for Terms, Privacy and Guidelines.
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh]" style={{ paddingTop: "var(--safe-top)" }}>
      <header className="sticky top-0 z-10 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-10">
          <Link href="/" aria-label="This or That" className="flex items-center gap-2">
            <LogoMark size={22} />
            <Wordmark size={16} className="hidden sm:inline" />
          </Link>
          <LegalTabs />
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-16 px-5 pb-16 pt-8 md:px-10 md:pt-14 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <LegalToc />
        </aside>
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">Last updated · {LEGAL_UPDATED}</p>
          <article className="legal mt-3">{children}</article>
          <footer className="mt-12 border-t border-border pt-5 text-[13px] text-text-secondary">
            {CONTACT_EMAIL ? (
              <>
                Questions?{" "}
                <a className="text-accent" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
              </>
            ) : (
              <>Questions? Use Report a problem in Settings.</>
            )}
          </footer>
        </div>
      </div>
    </div>
  );
}
