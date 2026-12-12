"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { createDuoAction } from "@/lib/actions/duo";
import { PACK_STYLE } from "@/lib/duo";

// Together Mode.dc.html · Pick a pack.
const PACKS = [
  { slug: "couples", name: "Couples", sub: "10 debates · spicy", hot: true },
  { slug: "besties", name: "Besties", sub: "10 debates" },
  { slug: "food", name: "Food fights", sub: "10 debates" },
  { slug: "lagos_london", name: "Lagos vs London", sub: "10 debates" },
  { slug: "random", name: "Random 10", sub: "From what’s hot" },
];

export function DuoPackPicker({ popular }: { popular: { id: string; prompt: string }[] }) {
  const router = useRouter();
  const [pack, setPack] = useState("couples");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const custom = pack === "custom";
  const ready = !custom || picked.length === 10;

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 10 ? p : [...p, id]));

  const start = async () => {
    setBusy(true);
    setError(null);
    const res = await createDuoAction(pack, custom ? picked : undefined);
    if (!res.ok) {
      setError(res.error);
      setBusy(false);
      return;
    }
    router.push(`/duo/${res.data}`);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-120px)] w-full max-w-[560px] flex-col gap-4 px-5 pb-[calc(var(--safe-bottom)+110px)] pt-5">
      <div className="flex items-center justify-between">
        <Link href="/play" className="text-[16px] text-text-secondary">
          Cancel
        </Link>
        <span className="rounded-full bg-surface-raised px-3 py-1.5 text-[15px] font-semibold text-text-primary">♥ Duo test</span>
        <span className="w-12" />
      </div>

      <h1 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.035em] text-text-primary">
        How in sync
        <br />
        are you <span className="serif-or text-accent">really?</span>
      </h1>
      <p className="text-[14px] leading-[1.45] text-text-secondary">
        Pick a pack. You both answer the same 10 debates without seeing each other’s picks. Then the truth.
      </p>

      <div className="grid grid-cols-2 gap-2.5">
        {PACKS.map((p) => (
          <button
            key={p.slug}
            type="button"
            onClick={() => setPack(p.slug)}
            aria-pressed={pack === p.slug}
            className={clsx(
              "tap-scale relative flex h-[118px] flex-col justify-end rounded-[18px] p-3 text-left text-white",
              pack === p.slug && "ring-2 ring-accent ring-offset-2 ring-offset-background"
            )}
            style={{ background: PACK_STYLE[p.slug] }}
          >
            {p.hot && (
              <span className="absolute right-2.5 top-2.5 rounded-full bg-black/45 px-2 py-0.5 font-mono text-[9.5px] tracking-[0.1em]">
                HOT
              </span>
            )}
            <span className="text-[16px] font-bold tracking-[-0.01em]">{p.name}</span>
            <span className="text-[12px] opacity-85">{p.sub}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPack("custom")}
          aria-pressed={custom}
          className={clsx(
            "tap-scale flex h-[118px] flex-col items-center justify-center gap-1.5 rounded-[18px] border-[1.5px] border-dashed text-text-primary",
            custom ? "border-accent" : "border-border-strong"
          )}
        >
          <span className="text-[22px] text-accent">+</span>
          <span className="text-[14px] font-semibold">Make my own</span>
          <span className="text-[11px] text-text-muted">Pick 10 debates</span>
        </button>
      </div>

      {custom && (
        <div className="flex flex-col gap-2">
          <p className="label-mono text-text-muted">Pick 10 · {picked.length} / 10</p>
          {popular.map((c) => {
            const on = picked.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(c.id)}
                aria-pressed={on}
                className={clsx(
                  "tap-scale flex items-center gap-3 rounded-[16px] border px-3.5 py-3 text-left text-[14px] font-medium text-text-primary",
                  on ? "border-accent bg-accent/10" : "border-border bg-surface"
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px]",
                    on ? "border-accent bg-accent-fill text-white" : "border-border-strong"
                  )}
                >
                  {on ? "✓" : ""}
                </span>
                {c.prompt}
              </button>
            );
          })}
        </div>
      )}

      {error && <p className="text-[13px] text-danger">{error}</p>}
      <div className="mt-auto">
        <Button className="w-full" onClick={start} disabled={busy || !ready}>
          {busy ? "Setting it up…" : custom && !ready ? `Pick ${10 - picked.length} more` : "Next: invite someone"}
        </Button>
      </div>
    </div>
  );
}
