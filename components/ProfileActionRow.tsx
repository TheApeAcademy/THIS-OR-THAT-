"use client";

import { useState, cloneElement, isValidElement } from "react";
import Link from "next/link";
import { Sheet } from "@/components/ui/Sheet";
import { ChevronRightIcon } from "@/components/ui/icons";

export function ProfileActionRow({
  icon,
  label,
  trailing,
  href,
  content,
}: {
  icon: React.ReactNode;
  label: string;
  trailing?: React.ReactNode;
  /** Renders as a plain nav Link instead of a sheet-trigger when set. */
  href?: string;
  /**
   * Sheet content, e.g. `<EditCardForm ... />`. Must be a plain element (not
   * a function) since this component's parent is a Server Component - a
   * closure can't cross that boundary. We clone in `onClose` so the content
   * doesn't need the parent to wire it up.
   */
  content?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const row = (
    <>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-text-primary">
        {icon}
      </span>
      <span className="flex-1 text-[15px] text-text-primary">{label}</span>
      {trailing}
      <ChevronRightIcon size={16} className="text-text-secondary" />
    </>
  );

  if (href) {
    return (
      <Link href={href} className="tap-scale flex w-full items-center gap-3 px-4 py-3.5 text-left">
        {row}
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="tap-scale flex w-full items-center gap-3 px-4 py-3.5 text-left"
      >
        {row}
      </button>
      {content && (
        <Sheet open={open} onClose={close}>
          {isValidElement(content) ? cloneElement(content as React.ReactElement<{ onClose?: () => void }>, { onClose: close }) : content}
        </Sheet>
      )}
    </>
  );
}
