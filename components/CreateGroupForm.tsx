"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { createGroupAction } from "@/lib/actions/groups";

export function CreateGroupForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="tap-scale h-11 w-full rounded-full border border-dashed border-border-strong text-[14px] font-medium text-text-primary"
      >
        + Start a group
      </button>
    );
  }

  const submit = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const slug = await createGroupAction(name, description || null);
      router.push(`/groups/${slug}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-2 rounded-[20px] border border-border bg-surface p-4">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Group name, e.g. Wizkid FC"
        maxLength={60}
        className="h-12 w-full rounded-[14px] border border-border bg-background px-4 text-[15px] text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
      />
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What's this group about? (optional)"
        maxLength={300}
        rows={2}
        className="w-full resize-none rounded-[14px] border border-border bg-background px-4 py-3 text-[14px] text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
      />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={submit} disabled={!name.trim() || isSubmitting}>
          {isSubmitting ? "Creating…" : "Create"}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)} disabled={isSubmitting}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
