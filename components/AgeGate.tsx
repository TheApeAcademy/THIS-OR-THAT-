"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { OnboardingShell, primaryCta } from "@/components/onboarding/OnboardingShell";
import { confirmAgeAction } from "@/lib/actions/ageGate";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export function AgeGate({ onConfirmed, step = 0, steps = 4 }: { onConfirmed: () => void; step?: number; steps?: number }) {
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const thisYear = new Date().getFullYear();
  const daysInMonth = month && year ? new Date(Number(year), Number(month), 0).getDate() : 31;
  const birthdate =
    day && month && year && Number(day) <= daysInMonth
      ? `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
      : "";
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [underage, setUnderage] = useState(false);
  const [isPending, startTransition] = useTransition();

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const res = await confirmAgeAction(birthdate, agreed);
      if (res.ok) onConfirmed();
      else if (res.underage) setUnderage(true);
      else setError(res.error ?? "Something went wrong - try again.");
    });
  };

  if (underage) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 px-8 text-center">
        <p className="text-[30px] font-semibold leading-tight tracking-[-0.03em] text-text-primary">
          Come back when you&apos;re <span className="font-serif font-normal italic text-text-secondary">13.</span>
        </p>
        <p className="text-text-secondary">
          This or That is for people 13 and older. We&apos;ve removed the account and didn&apos;t keep your details.
        </p>
        <Link href="/explore" className="mt-3 text-[14px] font-semibold text-accent">
          Back to This or That
        </Link>
      </div>
    );
  }

  const field =
    "h-[52px] w-full appearance-none rounded-[14px] border border-border bg-surface px-3 text-center text-[16px] text-text-primary outline-none focus:border-accent";

  return (
    <OnboardingShell
      step={step}
      steps={steps}
      title="When’s your"
      tail="birthday?"
      sub="We use this to keep content age-appropriate. It isn’t shown on your card unless you choose zodiac."
      footer={
        <>
          {error && <p className="rounded-[14px] bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
          <button className={primaryCta} onClick={submit} disabled={isPending || !birthdate || !agreed}>
            {isPending ? "Checking…" : "Continue"}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-[1fr_1.4fr_1fr] gap-2">
        <select aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)} className={field}>
          <option value="">Day</option>
          {Array.from({ length: daysInMonth }, (_, i) => (
            <option key={i} value={String(i + 1)}>{i + 1}</option>
          ))}
        </select>
        <select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className={field}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={String(i + 1)}>{m}</option>
          ))}
        </select>
        <select aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)} className={field}>
          <option value="">Year</option>
          {Array.from({ length: 100 }, (_, i) => thisYear - i).map((y) => (
            <option key={y} value={String(y)}>{y}</option>
          ))}
        </select>
      </div>

      <label className="mt-6 flex items-start gap-3 text-[13px] leading-relaxed text-text-secondary">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[var(--accent)]"
        />
        <span>
          I agree to the{" "}
          <Link href="/terms" target="_blank" className="text-text-primary underline underline-offset-2">Terms</Link>,{" "}
          <Link href="/privacy" target="_blank" className="text-text-primary underline underline-offset-2">Privacy Policy</Link>{" "}
          and{" "}
          <Link href="/guidelines" target="_blank" className="text-text-primary underline underline-offset-2">Community Guidelines</Link>.
        </span>
      </label>
    </OnboardingShell>
  );
}
