"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { needsContain, rememberRatio, useImageRatios } from "@/lib/imageRatio";

// A photo in a poll frame: cropped to fill when the shapes are close, shown
// whole on a blurred copy of itself when cropping would cut too much.
export function FitImage({ src, alt, sizes }: { src: string; alt: string; sizes: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<number | undefined>();
  const [ratio] = useImageRatios([src]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth && el.clientHeight) setFrame(el.clientWidth / el.clientHeight);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const contain = needsContain(ratio, frame);
  return (
    <div ref={box} className="absolute inset-0">
      {contain && (
        <Image
          src={src}
          alt=""
          aria-hidden
          fill
          sizes="64px"
          className="scale-125 object-cover opacity-60 blur-2xl saturate-150"
          draggable={false}
        />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        className={contain ? "object-contain" : "object-cover"}
        draggable={false}
        onLoad={(e) => rememberRatio(src, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
      />
    </div>
  );
}
