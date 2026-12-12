"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { clsx } from "clsx";
import { UpgradeProButton } from "@/components/UpgradeProButton";
import type { DicebearChoice } from "@/components/DicebearAvatarBuilder";

const AvaturnAvatarCreator = dynamic(
  () => import("@/components/AvaturnAvatarCreator").then((m) => m.AvaturnAvatarCreator),
  { ssr: false }
);
const Avatar3DViewer = dynamic(
  () => import("@/components/Avatar3DViewer").then((m) => m.Avatar3DViewer),
  { ssr: false }
);
const DicebearAvatarBuilder = dynamic(
  () => import("@/components/DicebearAvatarBuilder").then((m) => m.DicebearAvatarBuilder),
  { ssr: false }
);

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 15V4m0 0 4 4m-4-4-4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TopBarButton({
  onClick,
  children,
  square = false,
  filled = false,
}: {
  onClick: () => void;
  children: React.ReactNode;
  square?: boolean;
  filled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "tap-scale flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-semibold backdrop-blur-sm",
        square ? "w-10" : "px-3.5",
        filled ? "bg-accent-fill text-white" : "bg-surface-2 text-text-primary"
      )}
    >
      {children}
    </button>
  );
}

export function AvatarStudio({
  avatarUrl,
  avatarModelUrl,
  isPro,
  userId,
  userEmail,
  dicebearOptions,
  onSaved,
  onDicebearSaved,
  onClose,
}: {
  avatarUrl: string | null;
  avatarModelUrl: string | null;
  isPro: boolean;
  userId: string;
  userEmail: string;
  dicebearOptions?: Partial<DicebearChoice> | null;
  onSaved: (modelUrl: string) => void;
  onDicebearSaved: (avatarUrl: string) => void;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState(false);

  const handleSaved = (modelUrl: string) => {
    onSaved(modelUrl);
    setEditing(false);
  };

  const handleDicebearSaved = (newAvatarUrl: string) => {
    onDicebearSaved(newAvatarUrl);
    setEditing(false);
  };

  const share = async () => {
    if (!avatarUrl) return;
    try {
      if (navigator.share) {
        await navigator.share({ url: avatarUrl, title: "My 3D avatar" });
      } else {
        await navigator.clipboard.writeText(avatarUrl);
      }
    } catch {
      // user cancelled the share sheet - not an error
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background" style={{ paddingTop: editing && !isPro ? "var(--safe-top)" : undefined }}>
      {editing && !isPro ? (
        <DicebearAvatarBuilder
          initialOptions={dicebearOptions}
          onSaved={handleDicebearSaved}
          onCancel={() => setEditing(false)}
        />
      ) : (
      <>
      <div
        className="flex items-center justify-between px-4 pb-3"
        style={{ paddingTop: "calc(var(--safe-top) + 12px)" }}
      >
        <TopBarButton onClick={onClose} square>
          <CloseIcon />
        </TopBarButton>

        <div className="flex gap-2">
          {avatarUrl && !editing && (
            <TopBarButton onClick={share}>
              <ShareIcon />
              Share
            </TopBarButton>
          )}
          {!editing && (
            <TopBarButton onClick={() => setEditing(true)} filled>
              Edit
            </TopBarButton>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {editing ? (
          <AvaturnAvatarCreator variant="fullscreen" onSaved={handleSaved} />
        ) : isPro && avatarModelUrl ? (
          <Avatar3DViewer url={avatarModelUrl} className="h-full w-full" />
        ) : avatarUrl ? (
          <div className="flex h-full w-full items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={avatarUrl} alt="Your avatar" className="h-56 w-56 rounded-full bg-surface-2" />
          </div>
        ) : null}
      </div>

      {!editing && !isPro && (
        <div
          className="flex flex-col items-center gap-3 px-6 text-center"
          style={{ paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
        >
          <h2 className="text-[30px] font-semibold leading-tight tracking-[-0.02em] text-text-primary">
            Step into <span className="font-serif font-normal italic text-accent">3D.</span>
          </h2>
          <p className="max-w-xs text-sm text-text-secondary">A full-body avatar that turns, poses and reacts on your polls.</p>
          <UpgradeProButton userId={userId} userEmail={userEmail} label="Unlock 3D avatar" />
        </div>
      )}

      {!editing && isPro && !avatarModelUrl && (
        <div
          className="flex flex-col items-center gap-3 px-6 pb-10 text-center"
          style={{ paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
        >
          <p className="text-sm text-text-secondary">You haven&apos;t built a 3D avatar yet.</p>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="tap-scale h-12 w-full max-w-sm rounded-full bg-accent-fill text-[15px] font-semibold text-white"
          >
            Build my 3D avatar
          </button>
        </div>
      )}
      </>
      )}
    </div>
  );
}
