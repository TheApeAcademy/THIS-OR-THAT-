"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/guidelines", label: "Guidelines", short: "Rules" },
];

export function LegalTabs() {
  const pathname = usePathname();
  return (
    <nav className="flex items-center gap-0.5 rounded-full bg-surface p-1">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${
            pathname === t.href ? "bg-this text-this-contrast" : "text-text-secondary"
          }`}
        >
          {t.short ? (
            <>
              <span className="sm:hidden">{t.short}</span>
              <span className="hidden sm:inline">{t.label}</span>
            </>
          ) : (
            t.label
          )}
        </Link>
      ))}
    </nav>
  );
}

// "On this page": built from the article's h2s, with the one in view marked.
export function LegalToc() {
  const pathname = usePathname();
  const [items, setItems] = useState<{ id: string; text: string }[]>([]);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const heads = Array.from(document.querySelectorAll<HTMLHeadingElement>(".legal h2"));
    heads.forEach((h, i) => {
      if (!h.id) h.id = `s${i + 1}`;
    });
    const raf = requestAnimationFrame(() => setItems(heads.map((h) => ({ id: h.id, text: h.textContent ?? "" }))));
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-10% 0px -70% 0px" }
    );
    heads.forEach((h) => io.observe(h));
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [pathname]);

  if (items.length === 0) return null;
  return (
    <nav className="sticky top-24 hidden lg:block">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">On this page</p>
      <ol className="mt-4 border-l border-border">
        {items.map((it, i) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={`-ml-px block border-l py-1.5 pl-3 text-[13px] ${
                active === it.id ? "border-accent text-text-primary" : "border-transparent text-text-muted hover:text-text-secondary"
              }`}
            >
              {i + 1}. {it.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
