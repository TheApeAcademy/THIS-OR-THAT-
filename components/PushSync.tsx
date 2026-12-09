"use client";

import { useEffect } from "react";
import { syncPush } from "@/lib/push";

export function PushSync() {
  useEffect(() => {
    const t = setTimeout(() => syncPush().catch(() => {}), 3000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
