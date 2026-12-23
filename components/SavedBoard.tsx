"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { ComparisonCardData } from "@/components/ComparisonCard";
import { SaveIcon } from "@/components/ui/icons";
import { Tabs } from "@/components/ui/Tabs";
import {
  createCollectionAction,
  deleteCollectionAction,
  moveBookmarkAction,
  toggleSaveComparisonAction,
} from "@/lib/actions/saves";

export interface SavedCollection {
  id: string;
  name: string;
}

export interface SavedItem {
  card: ComparisonCardData;
  collectionId: string | null;
}

const ALL_TAB = "all";

export function SavedBoard({
  initialCollections,
  initialItems,
}: {
  initialCollections: SavedCollection[];
  initialItems: SavedItem[];
}) {
  const [collections, setCollections] = useState(initialCollections);
  const [items, setItems] = useState(initialItems);
  const [tab, setTab] = useState(ALL_TAB);
  const [newName, setNewName] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);
  const [, startTransition] = useTransition();

  const tabOptions = useMemo(
    () => [{ value: ALL_TAB, label: "All saved" }, ...collections.map((c) => ({ value: c.id, label: c.name }))],
    [collections]
  );

  const visibleItems = tab === ALL_TAB ? items : items.filter((i) => i.collectionId === tab);

  const handleRemove = (comparisonId: string) => {
    setItems((prev) => prev.filter((i) => i.card.id !== comparisonId));
    startTransition(async () => {
      await toggleSaveComparisonAction(comparisonId, false).catch(() => {});
    });
  };

  const handleMove = (comparisonId: string, collectionId: string | null) => {
    setItems((prev) => prev.map((i) => (i.card.id === comparisonId ? { ...i, collectionId } : i)));
    startTransition(async () => {
      await moveBookmarkAction(comparisonId, collectionId).catch(() => {});
    });
  };

  const handleCreateCollection = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    startTransition(async () => {
      const created = await createCollectionAction(trimmed).catch(() => null);
      if (created) {
        setCollections((prev) => [...prev, { id: created.id, name: created.name }]);
        setTab(created.id);
      }
    });
    setNewName("");
    setShowNewForm(false);
  };

  const handleDeleteCollection = (collectionId: string) => {
    setCollections((prev) => prev.filter((c) => c.id !== collectionId));
    setItems((prev) => prev.map((i) => (i.collectionId === collectionId ? { ...i, collectionId: null } : i)));
    if (tab === collectionId) setTab(ALL_TAB);
    startTransition(async () => {
      await deleteCollectionAction(collectionId).catch(() => {});
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 overflow-x-auto">
          <Tabs options={tabOptions} value={tab} onChange={setTab} />
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="tap-scale shrink-0 rounded-full border border-border px-3 py-1.5 text-sm font-semibold text-text-secondary"
        >
          + New
        </button>
      </div>

      {showNewForm && (
        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Collection name"
            className="min-w-0 flex-1 rounded-full border border-border bg-surface px-3 py-2 text-sm text-text-primary outline-none focus:border-accent"
            autoFocus
          />
          <button
            type="button"
            onClick={handleCreateCollection}
            className="tap-scale shrink-0 rounded-full bg-accent-fill px-4 py-2 text-sm font-semibold text-accent-contrast"
          >
            Create
          </button>
        </div>
      )}

      {tab !== ALL_TAB && (
        <button
          type="button"
          onClick={() => handleDeleteCollection(tab)}
          className="text-xs font-medium text-danger underline"
        >
          Delete this collection
        </button>
      )}

      {visibleItems.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-center">
          <p className="text-[22px] font-semibold tracking-[-0.03em] text-text-primary">Nothing <span className="font-serif font-normal italic text-text-secondary">saved yet.</span></p>
          <p className="text-sm text-text-secondary">Tap the save icon on any debate to bookmark it.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {visibleItems.map((item) => {
            const c = item.card;
            const total = c.options.reduce((n, o) => n + o.voteCount, 0);
            const picked = c.options.find((o) => o.id === c.votedOptionId);
            const title = c.prompt || c.options.map((o) => o.label).join(" or ") + "?";
            return (
              <div key={c.id} className="rounded-[16px] border border-border bg-surface px-3 py-3">
                <div className="flex items-center gap-3">
                  <Link href={`/comparison/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 gap-0.5" aria-hidden>
                      <span className="flex-1 rounded-l-[10px] rounded-r-[3px] bg-this" />
                      <span className="flex-1 rounded-l-[3px] rounded-r-[10px] bg-accent" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold text-text-primary">{title}</span>
                      <span className="block truncate font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
                        {picked ? `Voted · ${picked.label}` : "Not voted yet"} · {total.toLocaleString("en")} {total === 1 ? "vote" : "votes"}
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleRemove(c.id)}
                    aria-label="Remove from saved"
                    className="tap-scale shrink-0 p-1 text-accent"
                  >
                    <SaveIcon size={18} filled />
                  </button>
                </div>
                {collections.length > 0 && (
                  <select
                    value={item.collectionId ?? ""}
                    onChange={(e) => handleMove(c.id, e.target.value || null)}
                    className="mt-2 ml-14 bg-transparent font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted outline-none"
                  >
                    <option value="">No collection</option>
                    {collections.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
