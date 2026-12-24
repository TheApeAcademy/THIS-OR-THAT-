"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { LANGUAGES, browserLanguage, languageName, saveLanguage, savedLanguage, subscribeLanguage } from "@/lib/language";

export function LanguageSettings({ onClose }: { onClose?: () => void }) {
  const saved = useSyncExternalStore(subscribeLanguage, savedLanguage, () => null);
  const device = useSyncExternalStore(subscribeLanguage, browserLanguage, () => null);

  return (
    <div className="space-y-4">
      <p className="text-[22px] font-semibold tracking-[-0.03em] text-text-primary">Translate to</p>
      <p className="text-xs text-text-secondary">
        Debates and comments in other languages get a Translate button. The rest of the app stays in English.
      </p>
      <select
        aria-label="Translate to"
        value={saved ?? ""}
        onChange={(e) => saveLanguage(e.target.value || null)}
        className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-[16px] text-text-primary outline-none focus:border-accent"
      >
        <option value="">Same as this device{device ? ` (${languageName(device)})` : ""}</option>
        {LANGUAGES.map((code) => (
          <option key={code} value={code}>
            {languageName(code)}
          </option>
        ))}
      </select>
      {onClose && (
        <Button variant="secondary" className="w-full" onClick={onClose}>
          Close
        </Button>
      )}
    </div>
  );
}
