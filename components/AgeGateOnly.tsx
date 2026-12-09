"use client";

import { useRouter } from "next/navigation";
import { AgeGate } from "@/components/AgeGate";

export function AgeGateOnly({ next }: { next?: string }) {
  const router = useRouter();
  return <AgeGate onConfirmed={() => router.replace(next ?? "/home")} />;
}
