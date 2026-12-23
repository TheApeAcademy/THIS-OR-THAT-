import { getZodiacByName } from "@/lib/zodiac";

export function ZodiacChip({ name, className }: { name: string | null; className?: string }) {
  const sign = getZodiacByName(name);
  if (!sign) return null;
  return (
    <span
      className={
        className ??
        "inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs font-semibold text-text-secondary"
      }
    >
      <span>{sign.symbol}</span>
      {sign.name}
    </span>
  );
}
