"use client";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { KNOWN_APPS } from "@/lib/apps";
import { daysInMonth, firstOfNextMonth, monthKey } from "@/lib/dates";
import { formatMinutes, MAX_HOURS, MIN_HOURS, perDay, poolAdvice, prorate } from "@/lib/quota";
import { Alert } from "../arc/alert/alert";
import { Badge } from "../arc/badge/badge";
import { Button } from "../arc/button/button";
import { ChipGroup } from "../arc/chip-group/chip-group";
import { Input } from "../arc/input/input";
import { AppGlyph } from "../app-glyph";
import { LoadState } from "../app-shell";
import { HelpTip } from "../help-tip";
import { Lottie } from "../lottie";
import { useToast } from "../toast";
import { WheelPicker } from "../wheel-picker";

/** Add or change an app's monthly pool: pick an app, then turn the hour wheel. */
export function QuotaNewScreen() {
  const { data, error, refetch } = useAppState();
  const params = useSearchParams();
  if (!data) return <LoadState error={error} retry={() => refetch()} />;
  const preset = params.get("app");
  const existing = preset ? data.quotas.find((q) => q.app.toLowerCase() === preset.toLowerCase()) : undefined;
  return (
    <QuotaFlow
      key={preset ?? "new"}
      taken={data.quotas.map((q) => q.app)}
      today={data.today}
      preset={preset}
      startHours={existing ? Math.round(existing.monthlyMinutes / 60) : 10}
    />
  );
}

const PRESETS = [5, 10, 15].map((n) => ({ value: String(n), label: `${n}h` }));

function QuotaFlow({ taken, today, preset, startHours }: { taken: string[]; today: string; preset: string | null; startHours: number }) {
  const router = useRouter();
  const toast = useToast();
  const { run, pending } = useMutate();
  const [app, setApp] = useState<string | null>(preset);
  const [custom, setCustom] = useState("");
  const [hours, setHours] = useState(startHours);
  const editing = !!preset && taken.some((t) => t.toLowerCase() === preset.toLowerCase());
  const month = monthKey(today);
  const daysLeft = daysInMonth(month) - Number(today.slice(8, 10)) + 1;
  const thisMonth = editing ? hours * 60 : prorate(hours * 60, today);

  const save = async () => {
    if (!app) return;
    const res = await run("saveQuota", { app, hours, today });
    if (!res.ok) return toast.fail(res.error);
    toast.say(`${app} has a budget: ${hours}h a month`);
    router.push("/quotas");
  };

  if (!app) {
    return (
      <main className="pt-safe flex min-h-dvh flex-col gap-4 px-5 pb-8">
        <Header onBack={() => router.push("/quotas")} title="Pick an app" />
        <Lottie name="screen-time-hero" loop className="mx-auto size-36" />
        <div className="flex flex-col gap-2">
          {KNOWN_APPS.map((a) => {
            const has = taken.some((t) => t.toLowerCase() === a.toLowerCase());
            return (
              <Button
                key={a}
                variant="secondary"
                size="lg"
                disabled={has}
                onClick={() => setApp(a)}
                className="!h-auto !min-h-[60px] !w-full !justify-start !px-3.5 [&>span]:!w-full"
              >
                <span className="flex w-full items-center gap-3 text-left">
                  <AppGlyph app={a} size={36} muted={has} />
                  <span className="flex-1 text-[15px] font-semibold">{a}</span>
                  {has ? <Badge size="sm" pill>Has a quota</Badge> : <ChevronRight size={18} className="text-(--text-muted)" aria-hidden="true" />}
                </span>
              </Button>
            );
          })}
        </div>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) setApp(custom.trim()); }}>
          <div className="flex-1">
            <Input label="Another app" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={40} placeholder="Name of the app" />
          </div>
          <Button type="submit" variant="secondary" size="lg" disabled={!custom.trim()}>Next</Button>
        </form>
      </main>
    );
  }

  return (
    <main className="pt-safe flex min-h-dvh flex-col gap-[18px] px-5 pb-[calc(28px+env(safe-area-inset-bottom))]">
      <Header onBack={() => (preset ? router.push("/quotas") : setApp(null))} title="Set a budget" />
      <div className="flex items-center gap-3">
        <AppGlyph app={app} size={44} />
        <span className="flex flex-col">
          <span className="text-lg font-bold">{app}</span>
          <span className="text-[13px] text-(--text-secondary)">{editing ? "Changing the monthly pool" : "A new monthly pool"}</span>
        </span>
      </div>
      <section className="flex flex-col items-center gap-3 rounded-(--radius-panel) border border-(--border) bg-(--surface) px-4 pt-4 pb-[18px]" aria-label="Monthly pool">
        <span className="flex items-center gap-0.5 text-[13px] text-(--text-secondary)">
          Monthly pool
          <HelpTip title="Monthly pool">One bucket of hours for the whole month, not a daily limit. Spend three hours on Sunday and none on Monday if you like. When it&apos;s empty the app locks until the 1st, and borrowing costs double.</HelpTip>
        </span>
        <WheelPicker value={hours} min={MIN_HOURS} max={MAX_HOURS} onChange={setHours} unit="hours" label="Hours per month" />
        <span className="text-sm text-(--text-secondary)">About {perDay(hours * 60, daysInMonth(month))} min a day, used however you like</span>
        <ChipGroup
          label="Quick picks"
          multiple={false}
          options={PRESETS}
          value={PRESETS.some((p) => p.value === String(hours)) ? [String(hours)] : []}
          onValueChange={(v) => v[0] && setHours(Number(v[0]))}
        />
      </section>
      <Alert tone="info" title="Tip">{poolAdvice(hours, null)}</Alert>
      {!editing && daysLeft < daysInMonth(month) && (
        <p className="text-[13px] leading-snug text-(--text-secondary)">
          This month has {daysLeft} days left, so it gets {formatMinutes(thisMonth)}. The full {hours}h starts on {firstOfNextMonth(today)}. Borrowing costs double.
        </p>
      )}
      <Button variant="accent" size="lg" onClick={save} loading={pending} className="mt-auto">Save quota</Button>
    </main>
  );
}

function Header({ onBack, title }: { onBack: () => void; title: string }) {
  return (
    <div className="-mx-2 flex items-center justify-between pb-1">
      <Button variant="ghost" aria-label="Back" onClick={onBack} className="!size-11 !p-0">
        <ArrowLeft size={22} aria-hidden="true" />
      </Button>
      <h1 className="text-[17px] font-bold">{title}</h1>
      <span className="w-11" />
    </div>
  );
}
