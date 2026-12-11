"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/client";

interface BackupCodeResult {
  success?: boolean;
  error?: string;
}

export function MfaChallenge() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [usingBackupCode, setUsingBackupCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.mfa.listFactors().then(({ data }) => {
      const totp = data?.totp.find((f) => f.status === "verified");
      setFactorId(totp?.id ?? null);
    });
  }, []);

  const submitTotp = async () => {
    if (!factorId || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError) throw challengeError;

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: code.trim(),
      });
      if (verifyError) throw verifyError;

      router.push("/home");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That code didn't work. Try again.");
      setSubmitting(false);
    }
  };

  const submitBackupCode = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: invokeError } = await supabase.functions.invoke<BackupCodeResult>(
        "verify-backup-code",
        { body: { code: code.trim() } }
      );
      if (invokeError || !data?.success) {
        throw new Error(data?.error ?? invokeError?.message ?? "That backup code didn't work.");
      }

      router.push("/home");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That backup code didn't work.");
      setSubmitting(false);
    }
  };

  const digits = code.replace(/\D/g, "").slice(0, 6);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[34px] font-semibold leading-[1.02] tracking-[-0.035em] text-text-primary">
          {usingBackupCode ? (
            <>Use a <span className="font-serif font-normal italic text-text-secondary">backup code.</span></>
          ) : (
            <>Check your <span className="font-serif font-normal italic text-text-secondary">app.</span></>
          )}
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-text-secondary">
          {usingBackupCode
            ? "Enter one of your unused backup codes."
            : "Enter the 6-digit code from your authenticator app."}
        </p>
      </div>

      {usingBackupCode ? (
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Backup code"
          autoFocus
          aria-label="Backup code"
          className="h-[52px] rounded-[14px] border border-border bg-surface px-4 text-center font-mono text-[18px] tracking-[0.2em] text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
        />
      ) : (
        <label className="relative block">
          <span className="sr-only">6-digit code</span>
          <input
            value={digits}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && digits.length === 6) submitTotp();
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            className="peer absolute inset-0 h-full w-full cursor-text opacity-0"
          />
          <div className="grid grid-cols-6 gap-2" aria-hidden>
            {Array.from({ length: 6 }, (_, i) => {
              const active = i === Math.min(digits.length, 5);
              return (
                <div
                  key={i}
                  className={`flex h-14 items-center justify-center rounded-[12px] border bg-surface font-mono text-[22px] text-text-primary ${
                    "border-border"
                  }`}
                  style={active ? { borderColor: "var(--accent)" } : undefined}
                >
                  {digits[i] ?? ""}
                </div>
              );
            })}
          </div>
        </label>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
      <Button
        onClick={usingBackupCode ? submitBackupCode : submitTotp}
        disabled={submitting || (usingBackupCode ? !code.trim() : digits.length !== 6 || !factorId)}
        className="!rounded-full !bg-this !text-this-contrast"
      >
        {submitting ? "Verifying…" : "Verify"}
      </Button>
      <p className="text-center text-[13px] text-text-secondary">
        {usingBackupCode ? "Got your phone? " : "Lost your device? "}
        <button
          type="button"
          onClick={() => {
            setUsingBackupCode((v) => !v);
            setCode("");
            setError(null);
          }}
          className="font-semibold text-text-primary"
        >
          {usingBackupCode ? "Use your authenticator app" : "Use a backup code"}
        </button>
      </p>
    </div>
  );
}
