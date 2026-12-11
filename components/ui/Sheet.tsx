"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { buzz, HAPTIC } from "@/lib/haptics";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function Sheet({ open, onClose, children }: SheetProps) {
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) buzz(HAPTIC.tap);
    mounted.current = true;
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[88dvh] max-w-md overflow-y-auto rounded-t-[28px] border border-b-0 border-border bg-surface"
            style={{ paddingBottom: "var(--safe-bottom)" }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 32, mass: 0.9 }}
          >
            <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-border-strong" />
            <div className="px-5 pb-5 pt-4">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
