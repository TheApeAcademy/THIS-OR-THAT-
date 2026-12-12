import type { ReactNode } from "react";
import { OnboardingRail, RailOffset } from "@/components/onboarding/OnboardingRail";

// Shared frame for every onboarding step: segmented progress up top, a
// serif-tailed headline, the step body, then a footer pinned to the bottom.
export function OnboardingShell({
  step,
  steps,
  title,
  tail,
  sub,
  footer,
  children,
  bodyClassName = "",
}: {
  step: number;
  steps: number;
  title: string;
  tail?: string;
  sub?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <RailOffset>
    <OnboardingRail step={step} />
    <div
      className="mx-auto flex h-[100dvh] max-w-md flex-col px-6 lg:max-w-lg"
      style={{ paddingTop: "calc(var(--safe-top) + 20px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
    >
      <div className="flex gap-1.5 lg:hidden" role="progressbar" aria-valuemin={1} aria-valuemax={steps} aria-valuenow={step + 1}>
        {Array.from({ length: steps }, (_, i) => (
          <span
            key={i}
            className={`h-[3px] flex-1 rounded-full transition-colors ${i <= step ? "bg-text-primary" : "bg-surface-2"}`}
          />
        ))}
      </div>
      <h1 className="mt-9 text-[34px] lg:mt-16 lg:text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] text-text-primary">
        {title}
        {tail && (
          <>
            {" "}
            <span className="font-serif font-normal italic text-text-secondary">{tail}</span>
          </>
        )}
      </h1>
      {sub && <p className="mt-2.5 text-[14px] leading-relaxed text-text-secondary">{sub}</p>}
      <div className={`mt-6 min-h-0 flex-1 ${bodyClassName}`}>{children}</div>
      {footer && <div className="mt-4 shrink-0 space-y-3">{footer}</div>}
    </div>
    </RailOffset>
  );
}

export const primaryCta =
  "flex h-[52px] w-full items-center justify-center rounded-full bg-this text-[15px] font-semibold text-this-contrast transition-opacity disabled:bg-surface-2 disabled:text-text-muted";
export const accentCta =
  "flex h-[52px] w-full items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-white transition-opacity disabled:opacity-50";
