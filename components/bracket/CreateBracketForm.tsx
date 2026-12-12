"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { createBracketAction } from "@/lib/actions/brackets";

interface Category {
  id: string;
  slug: string;
  label: string;
  emoji: string | null;
}

type Contender = { label: string; file: File | null; preview: string | null };

const empty = (): Contender => ({ label: "", file: null, preview: null });
const kicker = "font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted";

async function uploadImage(file: File): Promise<string> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Log in to upload photos.");
  const ext = file.name.split(".").pop();
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("comparison-images").upload(path, file);
  if (error) throw error;
  return supabase.storage.from("comparison-images").getPublicUrl(path).data.publicUrl;
}

// Bracket builder (Debate Types, section 04): 8 or 16 contenders, a round
// length, and seeding as listed (1 = top seed) or random.
export function CreateBracketForm({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [size, setSize] = useState<8 | 16>(8);
  const [roundHours, setRoundHours] = useState<6 | 24 | 48>(24);
  const [shuffle, setShuffle] = useState(false);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [contenders, setContenders] = useState<Contender[]>(() => Array.from({ length: 16 }, empty));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = contenders.slice(0, size);
  const filled = list.filter((c) => c.label.trim()).length;
  const ready = title.trim().length >= 3 && filled === size;
  const days = Math.round((Math.log2(size) * roundHours) / 24);

  const update = (i: number, patch: Partial<Contender>) =>
    setContenders((prev) => prev.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const pasteList = (i: number, text: string) => {
    const names = text.split(/\n|,/).map((n) => n.trim()).filter(Boolean);
    if (names.length < 2) return false;
    setContenders((prev) => prev.map((c, j) => (j >= i && j - i < names.length ? { ...c, label: names[j - i].slice(0, 60) } : c)));
    return true;
  };

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const withImages = await Promise.all(
        list.map(async (c) => ({ label: c.label.trim(), imageUrl: c.file ? await uploadImage(c.file) : null }))
      );
      const res = await createBracketAction({
        title,
        size,
        roundHours,
        contenders: withImages,
        categoryId: categoryId || null,
        shuffle,
      });
      if (res.error || !res.id) {
        setError(res.error ?? "Couldn't start the bracket.");
        setBusy(false);
        return;
      }
      router.push(`/bracket/${res.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't upload a photo.");
      setBusy(false);
    }
  };

  const seg = (on: boolean) =>
    clsx("tap-scale flex-1 rounded-full py-2 text-[14px] font-semibold", on ? "bg-text-primary text-background" : "text-text-secondary");

  return (
    <div className="space-y-5">
      <div>
        <p className={kicker}>Bracket title</p>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 120))}
          placeholder="Best fast food chain of all time"
          className="mt-2 w-full rounded-[16px] bg-surface-raised px-4 py-3.5 text-[18px] font-semibold text-text-primary placeholder:text-text-muted focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className={kicker}>Contenders</p>
          <div className="mt-2 flex rounded-full bg-surface-raised p-1">
            {([8, 16] as const).map((n) => (
              <button key={n} type="button" onClick={() => setSize(n)} className={seg(size === n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={kicker}>Each round</p>
          <div className="mt-2 flex rounded-full bg-surface-raised p-1">
            {([6, 24, 48] as const).map((h) => (
              <button key={h} type="button" onClick={() => setRoundHours(h)} className={seg(roundHours === h)}>
                {h}h
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="-mt-2 text-[13px] text-text-secondary">
        {Math.log2(size)} rounds, about {days < 1 ? `${Math.log2(size) * roundHours} hours` : `${days} day${days === 1 ? "" : "s"}`} start to champion.
      </p>

      <div>
        <div className="flex items-center justify-between">
          <p className={kicker}>
            Seeds · {filled}/{size}
          </p>
          <button
            type="button"
            onClick={() => setShuffle((v) => !v)}
            className={clsx("rounded-full px-3 py-1 text-[12px] font-semibold", shuffle ? "bg-accent-fill text-white" : "bg-surface-raised text-text-secondary")}
          >
            {shuffle ? "Random seeding" : "Seed as listed"}
          </button>
        </div>
        <p className="mt-1 text-[12px] text-text-muted">
          {shuffle ? "Order gets shuffled when you start." : "1 is the top seed: 1 plays " + size + " first."} Paste a list into any box to fill several.
        </p>
        <div className="mt-2 space-y-1.5">
          {list.map((c, i) => (
            <div key={i} className="flex items-center gap-2 rounded-[14px] bg-surface-raised px-2 py-1.5">
              <span className="w-6 text-center font-mono text-[12px] text-text-muted">{i + 1}</span>
              <input
                value={c.label}
                onChange={(e) => update(i, { label: e.target.value.slice(0, 60) })}
                onPaste={(e) => {
                  if (pasteList(i, e.clipboardData.getData("text"))) e.preventDefault();
                }}
                placeholder={`Contender ${i + 1}`}
                className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-text-primary placeholder:text-text-muted focus:outline-none"
              />
              <label className="tap-scale relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[10px] bg-surface text-text-muted">
                {c.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.preview} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span aria-hidden className="text-[18px] leading-none">+</span>
                )}
                <span className="sr-only">Add a photo for contender {i + 1}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) update(i, { file: f, preview: URL.createObjectURL(f) });
                  }}
                />
              </label>
            </div>
          ))}
        </div>
      </div>

      {categories.length > 0 && (
        <div>
          <p className={kicker}>Category</p>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="mt-2 w-full rounded-[14px] bg-surface-raised px-4 py-3 text-[15px] text-text-primary focus:outline-none"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji ? `${c.emoji} ` : ""}
                {c.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && <p className="text-[14px] text-danger">{error}</p>}

      <button
        type="button"
        onClick={submit}
        disabled={!ready || busy}
        className="tap-scale flex h-12 w-full items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-white disabled:opacity-40"
      >
        {busy ? "Starting…" : "Start the bracket"}
      </button>
      <p className="text-center text-[12px] text-text-muted">Round 1 goes live in the feed right away. Up to 3 brackets a day.</p>
    </div>
  );
}
