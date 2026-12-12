"use client";

import { useMemo, useState, useTransition } from "react";
import { createAvatar } from "@dicebear/core";
import { avataaars } from "@dicebear/collection";
import { clsx } from "clsx";
import { saveDicebearAvatarAction } from "@/lib/actions/avatar";

const TOP = [
  "shortFlat", "shortWaved", "shortRound", "shortCurly", "straight01", "straight02",
  "curly", "curvy", "dreads01", "fro", "bun", "bob", "miaWallace", "hat", "turban",
] as const;
const CLOTHING = [
  "blazerAndShirt", "blazerAndSweater", "collarAndSweater", "graphicShirt", "hoodie",
  "overall", "shirtCrewNeck", "shirtScoopNeck", "shirtVNeck",
] as const;
const EYES = [
  "default", "happy", "wink", "winkWacky", "surprised", "squint", "side", "closed",
  "hearts", "eyeRoll", "xDizzy",
] as const;
const EYEBROWS = [
  "defaultNatural", "raisedExcitedNatural", "sadConcernedNatural", "angryNatural",
  "flatNatural", "upDownNatural", "frownNatural", "unibrowNatural",
] as const;
const MOUTH = [
  "smile", "default", "twinkle", "serious", "concerned", "disbelief", "grimace",
  "screamOpen", "sad", "tongue",
] as const;
const FACIAL_HAIR = ["none", "beardLight", "beardMedium", "beardMajestic", "moustacheFancy", "moustacheMagnum"] as const;
const ACCESSORIES = ["none", "round", "prescription01", "prescription02", "sunglasses", "wayfarers", "kurt", "eyepatch"] as const;

// DiceBear's own default avataaars swatches - kept in sync so results
// look intentional rather than arbitrary.
const SKIN_COLORS = ["614335", "d08b5b", "ae5d29", "edb98a", "ffdbb4", "fd9841", "f8d25c"];
const HAIR_COLORS = ["a55728", "2c1b18", "b58143", "d6b370", "724133", "4a312c", "f59797", "ecdcbf", "c93305", "e8e1e1"];
const CLOTHES_COLORS = [
  "262e33", "65c9ff", "5199e4", "25557c", "e6e6e6", "929598", "3c4f5c", "b1e2ff",
  "a7ffc4", "ffafb9", "ffffb1", "ff488e", "ff5c5c", "ffffff",
];

export interface DicebearChoice {
  top: (typeof TOP)[number];
  clothing: (typeof CLOTHING)[number];
  eyes: (typeof EYES)[number];
  eyebrows: (typeof EYEBROWS)[number];
  mouth: (typeof MOUTH)[number];
  facialHair: (typeof FACIAL_HAIR)[number];
  accessories: (typeof ACCESSORIES)[number];
  skinColor: string;
  hairColor: string;
  clothesColor: string;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomChoice(): DicebearChoice {
  return {
    top: pick(TOP),
    clothing: pick(CLOTHING),
    eyes: pick(EYES),
    eyebrows: pick(EYEBROWS),
    mouth: pick(MOUTH),
    facialHair: "none",
    accessories: "none",
    skinColor: pick(SKIN_COLORS),
    hairColor: pick(HAIR_COLORS),
    clothesColor: pick(CLOTHES_COLORS),
  };
}

function toAvatarUri(choice: DicebearChoice): string {
  return createAvatar(avataaars, {
    seed: "tot",
    top: [choice.top],
    clothing: [choice.clothing],
    eyes: [choice.eyes],
    eyebrows: [choice.eyebrows],
    mouth: [choice.mouth],
    facialHair: choice.facialHair === "none" ? [] : [choice.facialHair],
    facialHairProbability: choice.facialHair === "none" ? 0 : 100,
    accessories: choice.accessories === "none" ? [] : [choice.accessories],
    accessoriesProbability: choice.accessories === "none" ? 0 : 100,
    skinColor: [choice.skinColor],
    hairColor: [choice.hairColor],
    clothesColor: [choice.clothesColor],
  }).toDataUri();
}

type PartKey = "skinColor" | "top" | "hairColor" | "eyes" | "eyebrows" | "mouth" | "facialHair" | "accessories" | "clothing" | "clothesColor";

// Part tabs from Avatar.dc.html. Shape parts show a live thumbnail of each
// variant; colour parts show swatches.
const PARTS: { key: PartKey; label: string; options: readonly string[]; color?: boolean }[] = [
  { key: "skinColor", label: "Skin", options: SKIN_COLORS, color: true },
  { key: "top", label: "Hair", options: TOP },
  { key: "hairColor", label: "Hair colour", options: HAIR_COLORS, color: true },
  { key: "eyes", label: "Eyes", options: EYES },
  { key: "eyebrows", label: "Brows", options: EYEBROWS },
  { key: "mouth", label: "Mouth", options: MOUTH },
  { key: "facialHair", label: "Facial hair", options: FACIAL_HAIR },
  { key: "accessories", label: "Glasses", options: ACCESSORIES },
  { key: "clothing", label: "Outfit", options: CLOTHING },
  { key: "clothesColor", label: "Outfit colour", options: CLOTHES_COLORS, color: true },
];

function PartPanel({
  part,
  choice,
  onPick,
}: {
  part: (typeof PARTS)[number];
  choice: DicebearChoice;
  onPick: (v: string) => void;
}) {
  const value = choice[part.key];
  // Thumbnails are rendered with everything else held constant so you see
  // exactly what that one change would look like.
  const thumbs = useMemo(
    () =>
      part.color ? [] : part.options.map((o) => toAvatarUri({ ...choice, [part.key]: o } as DicebearChoice)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [part, part.color ? null : choice]
  );

  if (part.color) {
    return (
      <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-6">
        {part.options.map((hex, i) => (
          <button
            key={hex}
            type="button"
            onClick={() => onPick(hex)}
            aria-label={`${part.label} ${i + 1}`}
            aria-pressed={value === hex}
            className={clsx(
              "tap-scale aspect-square rounded-2xl ring-offset-2 ring-offset-surface",
              value === hex && "ring-2 ring-accent"
            )}
            style={{ background: `#${hex}` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
      {part.options.map((o, i) => (
        <button
          key={o}
          type="button"
          onClick={() => onPick(o)}
          aria-label={`${part.label} ${String(i + 1).padStart(2, "0")}`}
          aria-pressed={value === o}
          className={clsx(
            "tap-scale relative aspect-square overflow-hidden rounded-2xl border-2 bg-surface-2",
            value === o ? "border-accent" : "border-transparent"
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbs[i]} alt="" className="h-full w-full object-cover" />
          <span className="absolute bottom-1 left-1.5 font-mono text-[11px] text-text-muted">
            {String(i + 1).padStart(2, "0")}
          </span>
        </button>
      ))}
    </div>
  );
}

const pillBtn =
  "tap-scale flex h-9 items-center gap-1.5 rounded-full border border-border-strong px-3.5 text-[13px] font-semibold text-text-primary disabled:opacity-40";

export function DicebearAvatarBuilder({
  initialOptions,
  onSaved,
  onCancel,
}: {
  variant?: "fullscreen";
  initialOptions?: Partial<DicebearChoice> | null;
  onSaved: (avatarUrl: string) => void;
  onCancel?: () => void;
}) {
  const [choice, setChoice] = useState<DicebearChoice>(() => ({ ...randomChoice(), ...(initialOptions ?? {}) }));
  const [history, setHistory] = useState<DicebearChoice[]>([]);
  const [partKey, setPartKey] = useState<PartKey>("skinColor");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const dataUri = useMemo(() => toAvatarUri(choice), [choice]);
  const part = PARTS.find((p) => p.key === partKey) ?? PARTS[0];

  const update = (next: DicebearChoice) => {
    setHistory((h) => [...h.slice(-19), choice]);
    setChoice(next);
  };
  const undo = () => {
    setHistory((h) => {
      const prev = h[h.length - 1];
      if (prev) setChoice(prev);
      return h.slice(0, -1);
    });
  };

  const save = () => {
    setError(null);
    startTransition(async () => {
      try {
        await saveDicebearAvatarAction(dataUri, choice as unknown as Record<string, string>);
        onSaved(dataUri);
      } catch {
        setError("Couldn't save your avatar - try again.");
      }
    });
  };

  const partIndex = part.options.indexOf(choice[part.key]);

  return (
    <div className="flex h-full w-full flex-col bg-background lg:flex-row">
      {/* Preview */}
      <div className="flex shrink-0 flex-col lg:flex-1 lg:border-r lg:border-border">
        <div className="flex h-14 items-center justify-between px-5">
          <button type="button" onClick={onCancel} className="text-[15px] text-text-secondary">
            Cancel
          </button>
          <p className="text-[15px] font-semibold text-text-primary lg:hidden">Your avatar</p>
          <button
            type="button"
            onClick={save}
            disabled={isPending}
            className="text-[15px] font-semibold text-accent disabled:opacity-60 lg:hidden"
          >
            {isPending ? "Saving" : "Done"}
          </button>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center pb-4">
          <div className="relative">
            <div className="rounded-full p-2.5" style={{ background: `#${choice.skinColor}33` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={dataUri}
                alt="Your avatar"
                className="h-44 w-44 rounded-full bg-surface lg:h-72 lg:w-72"
              />
            </div>
            <span className="absolute bottom-3 right-0 rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-black">
              {part.label} {partIndex + 1}
            </span>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className={pillBtn} onClick={() => update(randomChoice())} disabled={isPending}>
              <span aria-hidden>⤨</span> Shuffle
            </button>
            <button type="button" className={pillBtn} onClick={undo} disabled={isPending || history.length === 0}>
              <span aria-hidden>↶</span> Undo
            </button>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex min-h-0 flex-1 flex-col lg:max-w-[520px]">
        <div className="hidden items-center justify-between px-6 pb-2 pt-6 lg:flex">
          <h2 className="text-[30px] font-semibold tracking-[-0.02em] text-text-primary">Your avatar</h2>
          <button
            type="button"
            onClick={save}
            disabled={isPending}
            className="h-10 rounded-full bg-accent-fill px-5 text-[14px] font-semibold text-white disabled:opacity-60"
          >
            {isPending ? "Saving" : "Save"}
          </button>
        </div>
        <div className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-3 lg:flex-wrap lg:px-6">
          {PARTS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPartKey(p.key)}
              aria-pressed={partKey === p.key}
              className={clsx(
                "h-8 shrink-0 rounded-full border px-3 text-[13px] font-medium transition-colors",
                partKey === p.key
                  ? "border-transparent bg-this text-this-contrast"
                  : "border-border text-text-secondary"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div
          className="min-h-0 flex-1 overflow-y-auto rounded-t-[24px] bg-surface px-4 pt-4 lg:rounded-none lg:bg-transparent lg:px-6"
          style={{ paddingBottom: "calc(var(--safe-bottom) + 20px)" }}
        >
          <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">{part.label}</p>
          <PartPanel part={part} choice={choice} onPick={(v) => update({ ...choice, [part.key]: v })} />
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        </div>
      </div>
    </div>
  );
}
