"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { joinDuoAction } from "@/lib/actions/duo";
import { PACK_STYLE } from "@/lib/duo";

// What someone with the link sees before they're in the test.
export function DuoInviteCard({
  code,
  pack,
  packName,
  creator,
  signedIn,
  full,
  expired,
}: {
  code: string;
  pack: string;
  packName: string;
  creator: { username: string; avatar: string | null };
  signedIn: boolean;
  full: boolean;
  expired: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = encodeURIComponent(`/duo/${code}`);

  const join = async () => {
    setBusy(true);
    setError(null);
    const res = await joinDuoAction(code);
    if (!res.ok) {
      setError(res.error);
      setBusy(false);
      return;
    }
    router.refresh();
  };

  const closed = full ? "This Duo test already has two people." : expired ? "This Duo test link has expired." : null;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-120px)] w-full max-w-[560px] flex-col gap-4 px-5 pb-[calc(var(--safe-bottom)+110px)] pt-6">
      <div className="rounded-[24px] p-[18px] text-white" style={{ background: PACK_STYLE[pack] ?? PACK_STYLE.random }}>
        <p className="font-mono text-[10.5px] tracking-[0.12em] opacity-85">{packName.toUpperCase()} PACK · 10 DEBATES</p>
        <p className="mt-2 text-[24px] font-bold leading-[1.1] tracking-[-0.03em]">How in sync are you, really?</p>
      </div>

      <div className="flex items-center gap-3 rounded-[20px] border border-border bg-surface p-3.5">
        <Avatar src={creator.avatar} name={creator.username} size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-text-primary">@{creator.username} sent you a Duo test</p>
          <p className="text-[12.5px] text-text-secondary">{packName} pack · 10 debates · answer blind</p>
        </div>
      </div>

      <div className="flex gap-2.5 rounded-[16px] bg-surface-raised p-3.5">
        <span aria-hidden="true" className="text-accent">
          ◐
        </span>
        <p className="text-[13px] leading-[1.45] text-text-secondary">
          <b className="text-text-primary">You answer blind.</b> Neither of you sees the other’s picks until you’re both done.
        </p>
      </div>

      {error && <p className="text-[13px] text-danger">{error}</p>}
      <div className="mt-auto flex flex-col gap-2.5">
        {closed ? (
          <>
            <p className="text-center text-[14px] text-text-secondary">{closed}</p>
            <Link href={signedIn ? "/duo" : `/signup?next=${encodeURIComponent("/duo")}`} className="tap-scale inline-flex h-12 w-full items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-accent-contrast">
              Start your own Duo test
            </Link>
          </>
        ) : signedIn ? (
          <Button className="w-full" onClick={join} disabled={busy}>
            {busy ? "Joining…" : "Start"}
          </Button>
        ) : (
          <>
            <Link href={`/signup?next=${next}`} className="tap-scale inline-flex h-12 w-full items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-accent-contrast">
              Sign up to play
            </Link>
            <Link href={`/login?next=${next}`} className="text-center text-[14px] font-semibold text-text-secondary">
              I have an account
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
