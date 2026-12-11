"use client";

import clsx from "clsx";

// Exact date + time picking for Create: day chips (today plus the next six),
// quick times, and native date/time inputs for anything else. Shared by the
// "Ends at" mode of DurationPicker and the "Goes live" scheduler. Everything
// is in the poster's own local time; the server stores UTC.

const QUICK_TIMES: { label: string; h: number }[] = [
  { label: "9 am", h: 9 },
  { label: "12 pm", h: 12 },
  { label: "6 pm", h: 18 },
  { label: "9 pm", h: 21 },
];

const pad = (n: number) => String(n).padStart(2, "0");
const dateValue = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeValue = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function withDay(base: Date, day: Date): Date {
  const out = new Date(base);
  out.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  return out;
}

function withTime(base: Date, h: number, m: number): Date {
  const out = new Date(base);
  out.setHours(h, m, 0, 0);
  return out;
}

export function formatWhen(d: Date): string {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `Today · ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `Tomorrow · ${time}`;
  return `${d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${time}`;
}

/** Tomorrow at the given hour, local time. */
export function tomorrowAt(h: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(h, 0, 0, 0);
  return d;
}

export function DateTimeChooser({
  value,
  onChange,
  firstDay,
}: {
  value: Date;
  onChange: (d: Date) => void;
  /** The first day chip; defaults to today. */
  firstDay?: Date;
}) {
  const start = firstDay ?? new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
  const todayStr = new Date().toDateString();
  const tomorrowStr = tomorrowAt(0).toDateString();

  return (
    <div>
      <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">Day</p>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {days.map((d) => {
          const on = d.toDateString() === value.toDateString();
          const name =
            d.toDateString() === todayStr ? "Today" : d.toDateString() === tomorrowStr ? "Tomorrow" : d.toLocaleDateString(undefined, { weekday: "short" });
          return (
            <button
              key={d.toDateString()}
              type="button"
              onClick={() => onChange(withDay(value, d))}
              className={clsx(
                "tap-scale flex shrink-0 flex-col items-center rounded-[14px] border px-3 py-1.5 transition-colors",
                on ? "border-transparent bg-text-primary text-background" : "border-border text-text-secondary"
              )}
            >
              <span className="text-[13px] font-semibold">{name}</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] opacity-70">
                {d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mb-2 mt-3.5 font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">Time</p>
      <div className="flex flex-wrap gap-1.5">
        {QUICK_TIMES.map((t) => {
          const on = value.getHours() === t.h && value.getMinutes() === 0;
          return (
            <button
              key={t.label}
              type="button"
              onClick={() => onChange(withTime(value, t.h, 0))}
              className={clsx(
                "tap-scale h-9 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
                on ? "border-transparent bg-text-primary text-background" : "border-border text-text-secondary"
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 flex gap-2">
        <input
          type="date"
          aria-label="Date"
          value={dateValue(value)}
          onChange={(e) => {
            const [y, mo, da] = e.target.value.split("-").map(Number);
            if (!y || !mo || !da) return;
            onChange(withDay(value, new Date(y, mo - 1, da)));
          }}
          className="h-12 min-w-0 flex-1 rounded-[14px] border border-border-strong bg-surface px-3.5 text-[15px] font-semibold text-text-primary"
        />
        <input
          type="time"
          aria-label="Time"
          step={300}
          value={timeValue(value)}
          onChange={(e) => {
            const [h, m] = e.target.value.split(":").map(Number);
            if (Number.isNaN(h) || Number.isNaN(m)) return;
            onChange(withTime(value, h, m));
          }}
          className="h-12 w-[148px] shrink-0 rounded-[14px] border border-border-strong bg-surface px-3.5 text-[15px] font-semibold text-text-primary"
        />
      </div>
    </div>
  );
}

const MIN_LEAD_MINUTES = 5;
const MAX_LEAD_DAYS = 30;

/** Earliest/latest a post can be scheduled for, mirrored by the server. */
export function scheduleError(d: Date): string | null {
  const mins = (d.getTime() - Date.now()) / 60_000;
  if (mins < MIN_LEAD_MINUTES) return "Pick a time at least 5 minutes from now.";
  if (mins > MAX_LEAD_DAYS * 1440) return "You can schedule up to 30 days ahead.";
  return null;
}

export function GoesLivePicker({
  opensAt,
  onChange,
  lengthMinutes,
}: {
  opensAt: Date | null;
  onChange: (d: Date | null) => void;
  /** The poll's length, to show when it ends. */
  lengthMinutes: number | null;
}) {
  const err = opensAt ? scheduleError(opensAt) : null;
  const ends = opensAt && lengthMinutes ? new Date(opensAt.getTime() + lengthMinutes * 60_000) : null;

  return (
    <div>
      <p className="section-label mb-2.5">Goes live</p>
      <div className="flex rounded-full bg-surface-raised p-1">
        {[
          { key: "now", label: "Now" },
          { key: "later", label: "Schedule" },
        ].map((o) => {
          const on = (o.key === "later") === (opensAt !== null);
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.key === "later" ? (opensAt ?? tomorrowAt(9)) : null)}
              className={clsx(
                "h-9 flex-1 rounded-full text-[14px] font-semibold transition-colors",
                on ? "bg-text-primary text-background" : "text-text-secondary"
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>

      {opensAt === null ? (
        <p className="mt-2.5 text-[13px] text-text-secondary">Posts the moment you tap Post.</p>
      ) : (
        <div className="mt-3 rounded-[20px] bg-surface-raised p-4">
          <DateTimeChooser value={opensAt} onChange={onChange} />
          <div className="mt-4 flex flex-col gap-1.5 rounded-[14px] bg-surface px-3.5 py-3 text-[14px]">
            <div className="flex justify-between gap-3">
              <span className="text-text-secondary">Goes live</span>
              <span className="text-right font-semibold text-text-primary">{formatWhen(opensAt)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-text-secondary">Ends</span>
              <span className="text-right font-semibold text-text-primary">{ends ? formatWhen(ends) : "No limit"}</span>
            </div>
          </div>
          {err ? (
            <p className="mt-2.5 text-[12px] font-medium text-danger">{err}</p>
          ) : (
            <p className="mt-2.5 text-[12px] text-text-muted">
              Up to 30 days ahead. Only you can see it until then, and the time limit starts when it goes live.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
