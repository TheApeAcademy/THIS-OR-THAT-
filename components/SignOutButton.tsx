"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { signOutAction } from "@/lib/actions/auth";
import { disablePush } from "@/lib/push";

// Turns this device's push off before signing out, so a shared phone never
// keeps buzzing with the previous person's notifications.
export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="secondary"
      className="w-full"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await Promise.race([disablePush().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
        await signOutAction();
      }}
    >
      {busy ? "Signing out…" : "Sign out"}
    </Button>
  );
}
