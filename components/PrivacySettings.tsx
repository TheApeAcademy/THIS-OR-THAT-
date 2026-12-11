"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Toggle } from "@/components/ui/Toggle";
import { Button } from "@/components/ui/Button";
import { updateCardRequiresFollowAction } from "@/lib/actions/profile";
import { setAnonymousModeAction } from "@/lib/actions/anonymity";

export function PrivacySettings({
  initialCardRequiresFollow,
  initialAnonymousMode,
  onClose,
}: {
  initialCardRequiresFollow: boolean;
  initialAnonymousMode: boolean;
  onClose?: () => void;
}) {
  const [requiresFollow, setRequiresFollow] = useState(initialCardRequiresFollow);
  const [anonymousMode, setAnonymousMode] = useState(initialAnonymousMode);
  const [, startTransition] = useTransition();

  const toggleAnonymous = (next: boolean) => {
    setAnonymousMode(next);
    startTransition(async () => {
      try {
        await setAnonymousModeAction(next);
      } catch {
        setAnonymousMode(!next);
      }
    });
  };

  const toggle = (next: boolean) => {
    setRequiresFollow(next);
    startTransition(async () => {
      try {
        await updateCardRequiresFollowAction(next);
      } catch {
        setRequiresFollow(!next);
      }
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-[22px] font-semibold tracking-[-0.03em] text-text-primary">Privacy</p>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-text-primary">Anonymous mode</p>
          <p className="text-xs text-text-secondary">
            {anonymousMode
              ? "On: all your comments are masked and all your picks are private, including past ones. Turning it off later won't unmask anything."
              : "Mask every comment and keep every pick off your card, past ones included. Your votes still count."}
          </p>
        </div>
        <Toggle checked={anonymousMode} onChange={toggleAnonymous} label="Anonymous mode" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-text-primary">Only followers can view my card</p>
          <p className="text-xs text-text-secondary">
            Strangers who open your card link see a locked screen until they follow you.
          </p>
        </div>
        <Toggle checked={requiresFollow} onChange={toggle} label="Only followers can view my card" />
      </div>
      <Link href="/profile/connections" className="tap-scale block text-sm font-semibold text-accent">
        Manage blocked people →
      </Link>
      {onClose && (
        <Button variant="secondary" className="w-full" onClick={onClose}>
          Close
        </Button>
      )}
    </div>
  );
}
