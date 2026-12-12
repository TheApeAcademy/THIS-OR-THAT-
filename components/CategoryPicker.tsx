"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { OnboardingShell, primaryCta } from "@/components/onboarding/OnboardingShell";
import { buzz, HAPTIC } from "@/lib/haptics";

export interface CategoryOption {
  id: string;
  slug: string;
  label: string;
  emoji: string | null;
}

const MIN_SELECTED = 3;

export function CategoryPicker({
  categories,
  onContinue,
  isPending,
  error,
  step = 1,
  steps = 4,
}: {
  step?: number;
  steps?: number;
  categories: CategoryOption[];
  onContinue: (categoryIds: string[]) => void;
  isPending: boolean;
  error?: string | null;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (id: string) => {
    buzz(HAPTIC.tap);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    buzz(HAPTIC.confirm);
    setSelected(new Set(categories.map((c) => c.id)));
  };

  const remaining = MIN_SELECTED - selected.size;

  return (
    <OnboardingShell
      step={step}
      steps={steps}
      title="What do you"
      tail="argue about?"
      sub={`Pick at least ${MIN_SELECTED}. You’ll see more of these first.`}
      bodyClassName="overflow-y-auto"
      footer={
        <>
          {error && <p className="text-center text-sm text-danger">{error}</p>}
          <button className={primaryCta} disabled={remaining > 0 || isPending} onClick={() => onContinue([...selected])}>
            {isPending ? "Building your deck…" : remaining > 0 ? `Pick ${remaining} more` : `Continue with ${selected.size}`}
          </button>
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => {
          const active = selected.has(c.id);
          return (
            <button
              key={c.id}
              onClick={() => toggle(c.id)}
              aria-pressed={active}
              className={clsx(
                "tap-scale h-10 rounded-full border px-4 text-[14px] font-medium transition-colors",
                active ? "border-accent bg-accent-fill text-white" : "border-border bg-transparent text-text-primary"
              )}
            >
              {c.label}
            </button>
          );
        })}
      </div>
      <button onClick={selectAll} className="tap-scale mt-5 font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">
        Select all {categories.length}
      </button>
    </OnboardingShell>
  );
}
