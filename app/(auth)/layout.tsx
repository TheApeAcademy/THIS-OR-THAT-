import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";

// Auth.dc.html 1a: logo mark top-left, big headline with a serif accent
// word, placeholder-led fields, pill buttons - no card, no gradient.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex min-h-[100dvh] flex-col bg-background px-6"
      style={{ paddingTop: "calc(var(--safe-top) + 56px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
    >
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <Link href="/" aria-label="This or That" className="mb-7 w-fit">
          <LogoMark size={40} />
        </Link>
        {children}
      </div>
    </div>
  );
}
