"use client";

import { createContext, useContext, type ReactNode } from "react";
import { CheckIcon } from "@/components/ui/icons";
import { Logo } from "@/components/brand/Logo";

// Step names for the desktop "Setting up" rail. OnboardingFlow provides
// them; outside the flow (e.g. the standalone age gate) the rail hides.
const StepsContext = createContext<string[] | null>(null);
export const OnboardingStepsProvider = StepsContext.Provider;

export function OnboardingRail({ step }: { step: number }) {
  const labels = useContext(StepsContext);
  if (!labels) return null;
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-[300px] flex-col border-r border-border bg-surface px-8 py-10 lg:flex">
      <Logo />
      <p className="label-mono mt-12">Setting up</p>
      <ol className="mt-5 space-y-1">
        {labels.map((label, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <li
              key={label}
              aria-current={active ? "step" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] ${active ? "bg-surface-2 font-semibold text-text-primary" : done ? "text-text-secondary" : "text-text-muted"}`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${done ? "bg-success-text text-white" : active ? "bg-text-primary text-background" : "border border-border-input"}`}
              >
                {done ? <CheckIcon size={13} /> : i + 1}
              </span>
              {label}
            </li>
          );
        })}
      </ol>
      <p className="mt-auto text-[13px] leading-relaxed text-text-muted">You can change all of this later in Settings.</p>
    </aside>
  );
}

// Pushes step content clear of the rail on desktop, only when it shows.
export function RailOffset({ children }: { children: ReactNode }) {
  const labels = useContext(StepsContext);
  return <div className={labels ? "lg:pl-[300px]" : undefined}>{children}</div>;
}
