import { clsx } from "clsx";

// States.dc.html: every system state uses the split, so even failures
// look like the product.
export function DashedSplit({ className }: { className?: string }) {
  return (
    <div className={clsx("flex gap-0.5", className)} aria-hidden>
      <span className="h-[106px] w-[78px] rounded-l-[18px] rounded-r-md border border-dashed border-border-strong" />
      <span className="h-[106px] w-[78px] rounded-l-md rounded-r-[18px] border border-dashed border-accent/60" />
    </div>
  );
}

export function TippedSplit({ className }: { className?: string }) {
  return (
    <div className={clsx("flex items-center", className)} aria-hidden>
      <span className="h-[100px] w-[78px] -rotate-6 rounded-[18px] bg-this" />
      <span className="-ml-1 mt-3 h-[100px] w-[78px] rotate-[4deg] rounded-[18px] bg-accent" />
    </div>
  );
}

/** "That didn't *load*." - splits the last word into the serif accent. */
export function StateTitle({ text }: { text: string }) {
  const m = text.match(/^(.*\s)(\S+?)([.?!]*)$/);
  return (
    <p className="text-[28px] font-semibold leading-tight tracking-[-0.03em] text-text-primary">
      {m ? (
        <>
          {m[1]}
          <span className="serif-or">
            {m[2]}
            {m[3]}
          </span>
        </>
      ) : (
        text
      )}
    </p>
  );
}
