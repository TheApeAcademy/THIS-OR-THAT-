import { LogoMark, Wordmark } from "@/components/brand/Logo";

// A hard page load re-mounts the root layout, but client-side <Link>
// navigation doesn't - so this only ever appears once per real "launch."
// The hold-then-fade timing lives in the `splash-screen` CSS animation.
export function SplashScreen() {
  return (
    <div
      aria-hidden="true"
      className="splash-screen fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background"
    >
      <LogoMark size={96} />
      <Wordmark size={30} />
      <p className="text-sm text-text-secondary">Every choice tells a story.</p>
    </div>
  );
}
