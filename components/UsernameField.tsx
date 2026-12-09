"use client";

import { useState, useSyncExternalStore } from "react";
import { UserIcon } from "@/components/ui/icons";
import { randomHandle } from "@/lib/randomHandle";

/**
 * Signup username, Reddit-style: a random handle comes pre-filled so the
 * default is never your real name. Reroll it, or type your own.
 */
// The suggestion is random, so it's made on the client only: the server
// renders an empty field and hydration fills it in, with no mismatch.
let suggestion: string | null = null;
const noSubscribe = () => () => {};
const clientSuggestion = () => (suggestion ??= randomHandle());
const serverSuggestion = () => "";

export function UsernameField() {
  const suggested = useSyncExternalStore(noSubscribe, clientSuggestion, serverSuggestion);
  const [typed, setValue] = useState<string | null>(null);
  const value = typed ?? suggested;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="username" className="text-xs font-medium text-text-secondary">
        Username
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary">
          <UserIcon size={18} />
        </span>
        <input
          id="username"
          name="username"
          type="text"
          required
          minLength={3}
          maxLength={20}
          pattern="[a-zA-Z0-9_]{3,20}"
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-full rounded-lg border border-border bg-surface py-3 pl-11 pr-14 text-text-primary outline-none focus:border-accent"
        />
        <button
          type="button"
          onClick={() => setValue(randomHandle())}
          aria-label="Suggest another username"
          className="tap-scale absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-lg"
        >
          🎲
        </button>
      </div>
      <p className="text-xs text-text-secondary">
        Tip: skip your real name. Your opinions hit different when nobody&rsquo;s watching.
      </p>
    </div>
  );
}
