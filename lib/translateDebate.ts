import type { TypeMeta } from "@/lib/debateType";

interface DebateLike {
  prompt?: string | null;
  caption?: string | null;
  funFact?: string | null;
  typeMeta?: TypeMeta;
  options: { id: string; label: string }[];
}

/** Everything a reader sees, for guessing the language. */
export const debateText = (d: DebateLike) => [d.prompt, d.caption, ...d.options.map((o) => o.label)].filter(Boolean).join(" ");

/** The same debate with its words swapped for the translated ones (keys from translate-content). */
export function translateDebate<T extends DebateLike>(debate: T, texts: Record<string, string> | null): T {
  if (!texts) return debate;
  const meta = debate.typeMeta;
  return {
    ...debate,
    ...(debate.prompt ? { prompt: texts.prompt ?? debate.prompt } : {}),
    ...(debate.caption ? { caption: texts.caption ?? debate.caption } : {}),
    ...(debate.funFact ? { funFact: texts.fun_fact ?? debate.funFact } : {}),
    ...(meta?.left || meta?.right ? { typeMeta: { ...meta, left: texts.left ?? meta.left, right: texts.right ?? meta.right } } : {}),
    options: debate.options.map((o) => ({ ...o, label: texts[o.id] ?? o.label })),
  };
}
