"use client";

import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { CardFace } from "@/components/card/CardFace";
import { CARD_BASE, type CardFaceData, type CardStyle } from "@/lib/cardStyles";
import type { CardThemePalette } from "@/lib/cardThemes";

const WEB_FONTS = { sans: "var(--font-sans)", serif: "var(--font-serif)", mono: "var(--font-mono)" };

/** One face, drawn in container units so it fills whatever width it gets. */
export function ScaledFace({ style, back, data, palette, media }: { style: CardStyle; back?: boolean; data: CardFaceData; palette: CardThemePalette; media?: ReactNode }) {
  const base = CARD_BASE[style];
  return (
    <div className="w-full" style={{ containerType: "inline-size", aspectRatio: `${base.w} / ${base.h}` }}>
      <CardFace style={style} back={back} data={data} palette={palette} fonts={WEB_FONTS} emoji media={media} u={(n) => `${((n / base.w) * 100).toFixed(4)}cqw`} />
    </div>
  );
}

/** The card as shown on its page: the Trading card flips to its DNA side. */
export function CardView({ style, data, palette, media }: { style: CardStyle; data: CardFaceData; palette: CardThemePalette; media?: ReactNode }) {
  const [flipped, setFlipped] = useState(false);
  const shadow = { filter: `drop-shadow(0 30px 50px ${palette.swatch}55)` };

  if (style !== "trading") {
    return (
      <div style={shadow}>
        <ScaledFace style={style} data={data} palette={palette} />
      </div>
    );
  }

  return (
    <div>
      <div style={{ perspective: 1600, ...shadow }}>
        <motion.button
          type="button"
          aria-label={flipped ? "Show the front of the card" : "Flip to the full Preference DNA"}
          onClick={() => setFlipped((f) => !f)}
          className="relative block w-full text-left"
          style={{ transformStyle: "preserve-3d" }}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <div style={{ backfaceVisibility: "hidden" }}>
            <ScaledFace style="trading" data={data} palette={palette} media={media} />
          </div>
          <div className="absolute inset-0" style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>
            <ScaledFace style="trading" back data={data} palette={palette} />
          </div>
        </motion.button>
      </div>
      <p className="mt-3 text-center text-[12px] text-text-muted">
        {flipped ? "Tap to flip back" : "Tap the card to see the full DNA"}
      </p>
    </div>
  );
}
