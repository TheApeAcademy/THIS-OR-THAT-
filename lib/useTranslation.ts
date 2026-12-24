"use client";

import { useState, useSyncExternalStore } from "react";
import { invokeEdgeFunction } from "@/lib/edgeFunctions";
import { needsTranslation, readerLanguage, subscribeLanguage } from "@/lib/language";

export type TranslationKind = "debate" | "comment" | "card_comment" | "group_post" | "group_comment";

export interface Translation {
  /** Offer the button at all. */
  offered: boolean;
  /** Translated strings by field ("prompt", "body", an option's id…), null while showing the original. */
  texts: Record<string, string> | null;
  source: string | null;
  status: "idle" | "loading" | "same" | "error";
  error: string | null;
  toggle: () => void;
}

/** Translate on tap, like X: swap in the reader's language, tap again for the original. */
export function useTranslation(kind: TranslationKind, id: string, original: string, enabled = true): Translation {
  const lang = useSyncExternalStore(subscribeLanguage, readerLanguage, () => null);
  const [result, setResult] = useState<{ for: string; source: string; texts: Record<string, string> } | null>(null);
  const [shown, setShown] = useState(false);
  const [status, setStatus] = useState<Translation["status"]>("idle");
  const [error, setError] = useState<string | null>(null);

  // A result only counts for the text and language it was made for.
  const forKey = `${lang}:${original}`;
  const current = result?.for === forKey ? result : null;
  const same = !!current && current.source === lang;

  const toggle = async () => {
    if (current) {
      setShown((s) => !s);
      return;
    }
    if (status === "loading") return;
    setStatus("loading");
    setError(null);
    const { data, error: failed } = await invokeEdgeFunction<{ source: string; texts: Record<string, string> }>("translate-content", { kind, id, lang });
    if (failed || !data?.texts) {
      setStatus("error");
      setError(failed?.message ?? "Couldn't translate that. Try again.");
      return;
    }
    setResult({ for: forKey, source: data.source, texts: data.texts });
    setShown(true);
    setStatus("idle");
  };

  return {
    // A temp id is a comment still being posted.
    offered: enabled && !!lang && !id.startsWith("temp") && needsTranslation(original, lang),
    texts: current && shown && !same ? current.texts : null,
    source: current?.source ?? null,
    status: same ? "same" : status,
    error,
    toggle,
  };
}
