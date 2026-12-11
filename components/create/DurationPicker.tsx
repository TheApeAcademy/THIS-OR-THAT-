"use client";

import clsx from "clsx";

// Poll length: "No limit" (the default - open debates that just keep a
// running score) or any length from 10 minutes to 30 days, set with three
// sliders. Quick picks just preset the sliders. Limits mirror the server's
// MIN_EXPIRY_MINUTES / MAX_EXPIRY_DAYS in lib/actions/createComparison.ts.

export const MIN_MINUTES = 10;
export const MAX_DAYS = 30;
const MAX_MINUTES = MAX_DAYS * 24 * 60;

const PRESETS: { label: string; minutes: number | null }[] = [
  { label: "No limit", minutes: null },
  { label: "10 min", minutes: 10 },
  { label: "30 min", minutes: 30 },
  { label: "1 hour", minutes: 60 },
  { label: "2 hours", minutes: 120 },
  { label: "1 day", minutes: 1440 },
  { label: "7 days", minutes: 7 * 1440 },
  { label: "30 days", minutes: MAX_MINUTES },
];

function split(total: number) {
  return { d: Math.floor(total / 1440), h: Math.floor((total % 1440) / 60), m: total % 60 };
}

export function formatDuration(total: number): string {
  const { d, h, m } = split(total);
  const parts = [d && `${d} ${d === 1 ? "day" : "days"}`, h && `${h} ${h === 1 ? "hour" : "hours"}`, m && `${m} min`].filter(Boolean);
  return parts.join(" ") || "0 min";
}

function compact(total: number): string {
  const { d, h, m } = split(total);
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ");
}

function endsAt(total: number): string {
  const end = new Date(Date.now() + total * 60_000);
  const sameDay = end.toDateString() === new Date().toDateString();
  const time = end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (sameDay) return `today at ${time}`;
  return `${end.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} at ${time}`;
}

export function DurationPicker({
  minutes,
  onChange,
  label = "Time limit",
  allowNoLimit = true,
}: {
  minutes: number | null;
  onChange: (m: number | null) => void;
  label?: string;
  /** Predictions must lock at a set time. */
  allowNoLimit?: boolean;
}) {
  const { d, h, m } = split(minutes ?? 60);
  const set = (nd: number, nh: number, nm: number) => {
    const total = Math.min(MAX_MINUTES, nd * 1440 + nh * 60 + nm);
    onChange(Math.max(MIN_MINUTES, total));
  };
  const atMax = d >= MAX_DAYS;

  return (
    <div>
      <p className="section-label mb-2.5">{label}</p>
      <div className="flex flex-wrap gap-2">
        {PRESETS.filter((p) => allowNoLimit || p.minutes !== null).map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange(p.minutes)}
            className={clsx(
              "tap-scale h-9 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
              minutes === p.minutes ? "border-transparent bg-this text-this-contrast" : "border-border text-text-secondary"
            )}
          >
            {p.label}
          </button>
        ))}
        {minutes !== null && !PRESETS.some((p) => p.minutes === minutes) && (
          <span className="flex h-9 items-center rounded-full bg-this px-3.5 text-[13px] font-medium text-this-contrast">Custom</span>
        )}
      </div>

      {minutes === null ? (
        <p className="mt-2.5 text-[13px] leading-snug text-text-secondary">
          Stays open for good. People keep voting and the score keeps moving.
        </p>
      ) : (
        <div className="mt-3 rounded-[20px] bg-surface-raised p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="whitespace-nowrap text-[26px] font-semibold tracking-[-0.03em] text-text-primary" aria-label={formatDuration(minutes)}>
              {compact(minutes)}
            </p>
            <p className="text-right text-[13px] text-text-secondary">Ends {endsAt(minutes)}</p>
          </div>
          <Slider label="Days" value={d} max={MAX_DAYS} onChange={(v) => set(v, v >= MAX_DAYS ? 0 : h, v >= MAX_DAYS ? 0 : m)} />
          <Slider label="Hours" value={h} max={23} disabled={atMax} onChange={(v) => set(d, v, m)} />
          <Slider label="Minutes" value={m} max={55} step={5} disabled={atMax} onChange={(v) => set(d, h, v)} />
          <p className="mt-3 text-[12px] text-text-muted">Anywhere from 10 minutes to 30 days. Voting locks when time is up and everyone sees the result.</p>
        </div>
      )}
    </div>
  );
}

function Slider({
  label,
  value,
  max,
  step = 1,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <label className={clsx("mt-4 block", disabled && "opacity-40")}>
      <span className="flex justify-between font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
        <span>{label}</span>
        <span className="text-text-primary">{value}</span>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 h-2 w-full cursor-pointer accent-[var(--accent)]"
        aria-label={label}
      />
    </label>
  );
}
