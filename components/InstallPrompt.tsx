"use client";

import { LogoMark } from "@/components/brand/Logo";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "tot-install-prompt-dismissed";

function isIOSSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIOS && isSafari;
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function InstallPrompt({ bottomOffset = 88 }: { bottomOffset?: number }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIOSHint] = useState(() => !isStandalone() && isIOSSafari());
  const [dismissed, setDismissed] = useState(
    () => typeof window === "undefined" || localStorage.getItem(DISMISSED_KEY) === "1"
  );

  useEffect(() => {
    if (isStandalone()) return;

    const handler = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, "1");
    setDismissed(true);
  };

  if (dismissed || (!deferredPrompt && !showIOSHint)) return null;

  return (
    <div
      className="fixed inset-x-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-[20px] border border-border bg-surface px-3.5 py-3"
      style={{ bottom: `calc(var(--safe-bottom) + ${bottomOffset}px)` }}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-background">
        <LogoMark size={24} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-text-primary">Add to Home Screen</p>
        <p className="text-[12px] text-text-secondary">
          {deferredPrompt ? "Full screen, faster, with alerts." : "Tap Share, then “Add to Home Screen”."}
        </p>
      </div>
      {deferredPrompt ? (
        <button
          className="tap-scale h-9 shrink-0 rounded-full bg-this px-4 text-[13px] font-semibold text-this-contrast"
          onClick={async () => {
            await deferredPrompt.prompt();
            await deferredPrompt.userChoice;
            setDeferredPrompt(null);
            dismiss();
          }}
        >
          Install
        </button>
      ) : null}
      <button aria-label="Dismiss" className="tap-scale -mr-1 h-9 w-6 shrink-0 text-[18px] text-text-muted" onClick={dismiss}>
        ×
      </button>
    </div>
  );
}
