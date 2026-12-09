"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { confirmAgeAction } from "@/lib/actions/ageGate";

export function AgeGate({ onConfirmed }: { onConfirmed: () => void }) {
  const [birthdate, setBirthdate] = useState("");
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
        <p className="text-4xl">🙏</p>
        <p className="text-2xl font-extrabold tracking-tight text-text-primary">Come back when you&apos;re 13</p>
        <p className="text-text-secondary">
          This or That is for people 13 and older. We&apos;ve removed the account and didn&apos;t keep your details.
        </p>
        <Link href="/explore" className="mt-2 font-semibold text-accent">
          Back to This or That
        </Link>
      </div>
    );
  }

  return (
    <div
      className="flex h-[100dvh] flex-col gap-6 px-6 pb-10"
      style={{ paddingTop: "calc(var(--safe-top) + 24px)" }}
    >
      <div>
        <p className="text-2xl font-extrabold tracking-tight text-text-primary">Quick check 🎂</p>
        <p className="mt-2 text-text-secondary">
          When&apos;s your birthday? You need to be 13 or older to use This or That. We only ever show your zodiac
          sign - never the date - and only if you turn that on.
        </p>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-text-primary">Birthdate</span>
        <input
          type="date"
          value={birthdate}
          onChange={(e) => setBirthdate(e.target.value)}
          max={new Date().toISOString().slice(0, 10)}
          min="1900-01-01"
          className="w-full rounded-md border border-border bg-surface px-3 py-2.5 text-text-primary outline-none focus:border-accent"
        />
      </label>

      <label className="flex items-start gap-3 text-sm text-text-secondary">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
        />
        <span>
          I agree to the{" "}
          <Link href="/terms" target="_blank" className="font-semibold text-accent">
            Terms
          </Link>
          ,{" "}
          <Link href="/privacy" target="_blank" className="font-semibold text-accent">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/guidelines" target="_blank" className="font-semibold text-accent">
            Community Guidelines
          </Link>
          .
        </span>
      </label>

      {error && <p className="rounded-lg border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}

      <div className="flex-1" />
      <Button className="w-full" onClick={submit} disabled={isPending || !birthdate || !agreed}>
        {isPending ? "Checking…" : "Continue"}
      </Button>
    </div>
  );
}
