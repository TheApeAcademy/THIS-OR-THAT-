"use client";

import { clsx } from "clsx";
import { languageName } from "@/lib/language";
import type { Translation } from "@/lib/useTranslation";

export function TranslateButton({ translation: t, className }: { translation: Translation; className?: string }) {
  if (!t.offered) return null;
  const text = "text-[13px] font-medium normal-case tracking-normal";
  if (t.status === "same") return <p className={clsx(text, "text-text-secondary", className)}>Already in your language</p>;
  return (
    <button
      type="button"
      onClick={t.toggle}
      disabled={t.status === "loading"}
      aria-live="polite"
      className={clsx("tap-scale block text-left font-sans text-accent", text, className)}
    >
      {t.status === "loading"
        ? "Translating…"
        : t.status === "error"
          ? t.error
          : t.texts
            ? `Translated${t.source && t.source !== "und" ? ` from ${languageName(t.source)}` : ""} · Show original`
            : "Translate"}
    </button>
  );
}
