"use client";
import { Minus, Plus } from "@/components/pixel/icons";
import { useState } from "react";
import { dayDate, type ISODate } from "@/lib/dates";
import { endOf, lengthOf, SPAN_MAX, SPANS, type Span, type SpanUnit } from "@/lib/goals";
import { Button } from "../arc/button/button";
import SegmentedControl from "../arc/segmented-control/segmented-control";

const UNITS: SpanUnit[] = ["days", "weeks", "months"];

/** How long to give a goal, counted from today: the usual lengths, or any number of days, weeks or months, with a row of ticks showing what that looks like. */
export function SpanPicker({ label, today, value, onChange }: { label: string; today: ISODate; value: Span; onChange: (s: Span) => void }) {
  const [custom, setCustom] = useState(false);
  const end = endOf(today, value);
  const { steps, text } = lengthOf(today, end);
  const chip = (text: string, on: boolean, pick: () => void) => (
    <button
      key={text}
      type="button"
      aria-pressed={on}
      onClick={pick}
      className={`min-h-11 rounded-xl border px-2 text-[15px] font-medium transition-colors ${on ? "border-(--foreground) bg-(--foreground) text-(--background)" : "border-(--border-strong)"}`}
    >
      {text}
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={label} className="flex flex-col gap-2">
        <span className="text-sm font-medium">{label}</span>
        <div className="grid grid-cols-3 gap-2">
          {SPANS.map((s) =>
            chip(s.label, !custom && s.count === value.count && s.unit === value.unit, () => {
              setCustom(false);
              onChange({ count: s.count, unit: s.unit });
            }),
          )}
          {chip("Custom", custom, () => setCustom(true))}
        </div>
        {custom && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <div className="flex items-center rounded-xl border border-(--border-strong)">
              <Button type="button" variant="ghost" aria-label={`Fewer ${value.unit}`} disabled={value.count <= 1} onClick={() => onChange({ ...value, count: value.count - 1 })} className="!size-11 !p-0">
                <Minus size={18} aria-hidden="true" />
              </Button>
              <span className="w-8 text-center text-[17px] font-semibold tabular-nums" aria-live="polite">{value.count}</span>
              <Button type="button" variant="ghost" aria-label={`More ${value.unit}`} disabled={value.count >= SPAN_MAX[value.unit]} onClick={() => onChange({ ...value, count: value.count + 1 })} className="!size-11 !p-0">
                <Plus size={18} aria-hidden="true" />
              </Button>
            </div>
            <div className="min-w-[200px] flex-1">
              <SegmentedControl
                label="Counted in"
                fullWidth
                value={value.unit}
                onValueChange={(u) => onChange({ unit: u as SpanUnit, count: Math.min(value.count, SPAN_MAX[u as SpanUnit]) })}
                options={UNITS.map((u) => ({ value: u, label: u[0].toUpperCase() + u.slice(1) }))}
              />
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex h-5" style={{ gap: steps > 30 ? 2 : 4 }} aria-hidden="true">
          {Array.from({ length: steps }, (_, i) => (
            <span key={i} className={`min-w-0 flex-1 rounded-[3px] ${i === 0 ? "bg-(--accent)" : "bg-(--border-strong)"}`} />
          ))}
        </div>
        <div className="flex justify-between gap-3 text-[13px] text-(--text-secondary)">
          <span>Today</span>
          <span className="text-(--foreground)">{text}, to {dayDate(end, today)}</span>
        </div>
      </div>
    </div>
  );
}
