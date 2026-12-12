"use client";

import { useState, useTransition } from "react";
import { clsx } from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { LockIcon } from "@/components/ui/icons";
import { BirthdateField } from "@/components/BirthdateField";
import { UpgradeProButton } from "@/components/UpgradeProButton";
import { updateProfileCardAction, updateBirthdateAction, type SocialLinks } from "@/lib/actions/profile";
import { updateCardThemeAction, updateCardStyleAction, type CardVersionRow } from "@/lib/actions/card";
import { CARD_STYLES, cardStyleOf, type CardStyle } from "@/lib/cardStyles";
import { CARD_THEMES, type CardTheme } from "@/lib/cardThemes";
import { SOCIAL_PLATFORMS } from "@/components/ui/SocialIcons";
import { SPRING_BOUNCY, SPRING_SMOOTH } from "@/lib/motion";
import { formatRelativeTime } from "@/lib/relativeTime";

const THEME_KEYS = Object.keys(CARD_THEMES) as CardTheme[];

export function EditCardForm({
  initialBio,
  initialSocialLinks,
  initialBirthdate,
  initialTheme = "blue",
  initialStyle = "trading",
  versions = [],
  isPro = false,
  userId,
  userEmail,
  onClose,
}: {
  initialBio: string;
  initialSocialLinks: SocialLinks;
  initialBirthdate?: string;
  initialTheme?: string;
  initialStyle?: string;
  versions?: CardVersionRow[];
  isPro?: boolean;
  userId: string;
  userEmail: string;
  onClose?: () => void;
}) {
  const [bio, setBio] = useState(initialBio);
  const [links, setLinks] = useState<SocialLinks>(initialSocialLinks);
  const [birthdate, setBirthdate] = useState(initialBirthdate ?? "");
  const [theme, setTheme] = useState<CardTheme>((initialTheme as CardTheme) ?? "blue");
  const [look, setLook] = useState<CardStyle>(cardStyleOf(initialStyle));
  const [editing, setEditing] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [showHistory, setShowHistory] = useState(false);

  const shortLink = (v: string) =>
    v.replace(/^https?:\/\/(www\.)?/, "").replace(/^[^/]+\/(@?)/, "@").replace(/\/$/, "");

  const selectTheme = (next: CardTheme) => {
    if (CARD_THEMES[next].pro && !isPro) return;
    setTheme(next);
    updateCardThemeAction(next).catch(() => setTheme((initialTheme as CardTheme) ?? "blue"));
  };

  const selectLook = (next: CardStyle) => {
    const prev = look;
    setLook(next);
    updateCardStyleAction(next).catch(() => setLook(prev));
  };

  const save = () => {
    startTransition(async () => {
      await Promise.all([
        updateProfileCardAction(bio, links),
        birthdate !== (initialBirthdate ?? "") ? updateBirthdateAction(birthdate) : Promise.resolve(),
      ]);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  };

  const swatch = CARD_THEMES[theme]?.swatch ?? "#0066ff";
  const label = "font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted";

  return (
    <div>
      <div className="-mt-1 mb-4 flex items-center justify-between">
        <button type="button" onClick={() => onClose?.()} className="text-[15px] text-text-secondary">
          Cancel
        </button>
        <p className="text-[15px] font-semibold text-text-primary">Edit card</p>
        <button
          type="button"
          onClick={save}
          disabled={isPending}
          className="min-w-[44px] text-right text-[15px] font-semibold text-accent disabled:opacity-60"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={isPending ? "saving" : saved ? "saved" : "save"}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_BOUNCY}
              className="inline-block"
            >
              {isPending ? "Saving" : saved ? "Saved" : "Save"}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>

      {/* Live preview: the card in its theme with the bio as you type it. */}
      <div className="mx-auto mb-5 w-[188px]" style={{ filter: `drop-shadow(5px 6px 0 ${swatch})` }}>
        <div className="flex aspect-[3/4] flex-col justify-end rounded-[20px] bg-this p-4 text-this-contrast">
          <span className="mb-auto h-9 w-9 rounded-full" style={{ background: swatch }} />
          <p className="font-display-tight text-[22px] font-semibold leading-none">Your</p>
          <p className="font-serif text-[22px] italic leading-tight">card</p>
          <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug opacity-60">
            {bio || "Your bio shows here."}
          </p>
        </div>
      </div>

      <p className={label}>Look</p>
      <div className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-surface-2 p-1">
        {CARD_STYLES.map((st) => (
          <button
            key={st.key}
            type="button"
            onClick={() => selectLook(st.key)}
            aria-pressed={look === st.key}
            title={st.hint}
            className={clsx(
              "h-9 rounded-full text-[13px] font-semibold transition-colors",
              look === st.key ? "bg-surface-raised text-text-primary shadow-sm" : "text-text-secondary"
            )}
          >
            {st.short}
          </button>
        ))}
      </div>

      <p className={clsx(label, "mt-5")}>Theme</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {THEME_KEYS.map((key) => {
          const locked = CARD_THEMES[key].pro && !isPro;
          return (
            <button
              key={key}
              type="button"
              onClick={() => selectTheme(key)}
              aria-label={locked ? `${CARD_THEMES[key].label} theme (TOT Pro)` : `${CARD_THEMES[key].label} theme`}
              aria-pressed={theme === key}
              title={locked ? `${CARD_THEMES[key].label} - requires TOT Pro` : CARD_THEMES[key].label}
              className={clsx(
                "tap-scale relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-offset-[3px] ring-offset-surface",
                theme === key && "ring-2 ring-text-primary",
                locked && "opacity-60"
              )}
              style={{ background: CARD_THEMES[key].swatch }}
            >
              {locked && <LockIcon size={13} className="text-white drop-shadow" />}
            </button>
          );
        })}
      </div>
      {!isPro && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-2.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-text-secondary">More themes with Pro</p>
          <UpgradeProButton userId={userId} userEmail={userEmail} label="Go Pro" />
        </div>
      )}

      <div className="mt-5 flex items-baseline justify-between">
        <p className={label}>Bio</p>
      </div>
      <div className="mt-2 rounded-2xl bg-surface-2 px-4 pb-2 pt-3">
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={160}
          rows={2}
          placeholder="A short line about you"
          className="w-full resize-none bg-transparent text-[15px] text-text-primary outline-none placeholder:text-text-muted"
        />
        <p className="text-right font-mono text-[11px] text-text-muted">{bio.length}/160</p>
      </div>

      <div className="mt-5">
        <BirthdateField value={birthdate} onChange={setBirthdate} />
      </div>

      <p className={clsx(label, "mt-5")}>Socials</p>
      <div className="mt-2 overflow-hidden rounded-2xl bg-surface-2">
        {SOCIAL_PLATFORMS.map((p, i) => {
          const value = links[p.key] ?? "";
          const open = editing === String(p.key);
          return (
            <div key={p.key} className={clsx(i > 0 && "border-t border-border")}>
              <button
                type="button"
                onClick={() => setEditing(open ? null : String(p.key))}
                aria-expanded={open}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
              >
                <span className="text-text-muted">
                  <p.icon size={15} />
                </span>
                <span className="flex-1 text-[15px] text-text-secondary">{p.label}</span>
                <span className={clsx("max-w-[50%] truncate text-[15px]", value ? "text-text-primary" : "text-text-muted")}>
                  {value ? shortLink(value) : "Add"}
                </span>
              </button>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={SPRING_SMOOTH}
                    className="overflow-hidden"
                  >
                    <div className="flex gap-2 px-4 pb-3">
                      <input
                        value={value}
                        onChange={(e) => setLinks((prev) => ({ ...prev, [p.key]: e.target.value }))}
                        onKeyDown={(e) => e.key === "Enter" && setEditing(null)}
                        placeholder={`Paste your ${p.label} link`}
                        autoFocus
                        className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text-primary outline-none focus:border-accent"
                      />
                      {value && (
                        <button
                          type="button"
                          onClick={() => setLinks((prev) => ({ ...prev, [p.key]: "" }))}
                          className="text-sm text-danger"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {versions.length > 0 && (
        <div className="pt-4">
          <button type="button" onClick={() => setShowHistory((v) => !v)} className="text-sm font-semibold text-accent">
            {showHistory ? "Hide" : "Show"} card history
          </button>
          <AnimatePresence initial={false}>
            {showHistory && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={SPRING_SMOOTH}
                className="overflow-hidden"
              >
                <div className="mt-2 space-y-1.5">
                  {versions.map((v) => (
                    <div key={v.id} className="flex items-center justify-between font-mono text-[11px] text-text-muted">
                      <span>{CARD_THEMES[v.theme as CardTheme]?.label ?? v.theme} theme</span>
                      <span>{formatRelativeTime(v.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
