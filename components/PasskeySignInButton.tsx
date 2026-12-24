"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { Button } from "@/components/ui/Button";
import { finishPasskeySignInAction, startPasskeySignInAction } from "@/lib/actions/passkeyAuth";

const noSubscribe = () => () => {};

export function PasskeySignInButton({ next }: { next: string | null }) {
  const router = useRouter();
  const supported = useSyncExternalStore(noSubscribe, browserSupportsWebAuthn, () => false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const start = await startPasskeySignInAction();
      if (!start.options || !start.challengeRowId) throw new Error(start.error);
      const response = await startAuthentication({ optionsJSON: start.options });
      const result = await finishPasskeySignInAction(start.challengeRowId, response, next);
      if (!result.redirectTo) throw new Error(result.error);
      router.push(result.redirectTo);
      router.refresh();
    } catch (e) {
      // NotAllowedError is the person closing the prompt.
      if (!(e instanceof Error && e.name === "NotAllowedError")) {
        setError(e instanceof Error && e.message ? e.message : "Couldn't sign in with a passkey.");
      }
      setBusy(false);
    }
  };

  if (!supported) return null;
  return (
    <>
      <Button type="button" variant="secondary" onClick={signIn} disabled={busy}>
        {busy ? "Waiting for your passkey…" : "Sign in with a passkey"}
      </Button>
      {error && (
        <p role="alert" className="text-center text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}
