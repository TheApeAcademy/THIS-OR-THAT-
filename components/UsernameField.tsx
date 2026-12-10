"use client";

import { useState, useSyncExternalStore } from "react";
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
      <label htmlFor="username" className="sr-only">
        Username
      </label>
      <div className="relative">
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
          placeholder="Username"
          className="h-[52px] w-full rounded-[14px] border border-border bg-surface pl-4 pr-14 text-[15px] text-text-primary outline-none transition-colors placeholder:text-text-muted focus:border-accent"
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
      <p className="px-1 text-xs text-text-muted">
        Tip: skip your real name. Your opinions hit different when nobody&rsquo;s watching.
      </p>
    </div>
  );
}
