"use client";

import { useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { enablePush } from "@/lib/push";
import { OnboardingShell, accentCta } from "@/components/onboarding/OnboardingShell";

const SAMPLES = [
  { title: "Results are in", body: "Window seat or aisle? Aisle won, 51%." },
  { title: "Someone replied", body: "“Fruit on pizza is a dessert pretending…”" },
  { title: "You've been challenged", body: "Greatest rapper alive?" },
];

export function NotifyStep({
  step,
  steps,
  iosInstall,
  onDone,
}: {
  step: number;
  steps: number;
  iosInstall: boolean;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <OnboardingShell
      step={step}
      steps={steps}
      title="Don’t miss"
      tail="the verdict."
      sub={
        iosInstall
          ? "Add This or That to your Home Screen first (Share → Add to Home Screen), then turn these on from your profile."
          : "Get told when polls you voted on close, and when someone replies."
      }
      footer={
        <>
          {error && <p className="text-center text-sm text-danger">{error}</p>}
          {!iosInstall && (
            <button
              className={accentCta}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const res = await enablePush().catch(() => ({ error: "Couldn't turn on notifications - try again." }));
                setBusy(false);
                if (res.error) setError(res.error);
                else onDone();
              }}
            >
              {busy ? "Turning on…" : "Turn on notifications"}
            </button>
          )}
          <button onClick={onDone} className="h-10 w-full text-[14px] text-text-secondary">
            {iosInstall ? "Continue" : "Not now"}
          </button>
        </>
      }
    >
      <div className="relative" aria-hidden>
        {SAMPLES.map((n, i) => (
          <div
            key={n.title}
            className="mb-2.5 flex items-center gap-3 rounded-[18px] border border-border bg-surface px-4 py-3"
            style={{ marginInline: i * 6, opacity: 1 - i * 0.3 }}
          >
            <LogoMark size={24} />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-text-primary">{n.title}</p>
              <p className="truncate text-[12px] text-text-secondary">{n.body}</p>
            </div>
          </div>
        ))}
      </div>
    </OnboardingShell>
  );
}
