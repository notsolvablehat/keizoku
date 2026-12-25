"use client";
import { ArrowLeft, ChevronRight, Search, Smartphone } from "@/components/pixel/icons";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { COUNTS_APPS, listPhoneApps, type PhoneApp } from "@/data/device";
import type { Quota, QuotaRemoval } from "@/lib/types";
import { ConfirmMorph } from "../arc/confirm-morph/confirm-morph";
import { KNOWN_APPS } from "@/lib/apps";
import { daysInMonth, firstOfNextMonth, monthKey, shortDay } from "@/lib/dates";
import { formatMinutes, MAX_HOURS, MIN_HOURS, minutesIn, pendingRaise, perDay, poolAdvice, prorate } from "@/lib/quota";
import { Alert } from "../arc/alert/alert";
import { Badge } from "../arc/badge/badge";
import { Button } from "../arc/button/button";
import { ChipGroup } from "../arc/chip-group/chip-group";
import { Input } from "../arc/input/input";
import { AppGlyph } from "../app-glyph";
import { LoadState } from "../app-shell";
import { HelpTip } from "../help-tip";
import { PixelArt } from "@/components/pixel/art";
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
      quotas={data.quotas}
      today={data.today}
      preset={preset}
      presetPackage={existing?.package ?? null}
      existing={existing}
      removals={data.quotaRemovals}
      linkFirst={params.get("link") === "1" && !existing?.package}
      startHours={existing ? Math.round(minutesIn(existing, monthKey(data.today)) / 60) : 10}
    />
  );
}

const PRESETS = [5, 10, 15].map((n) => ({ value: String(n), label: `${n}h` }));

type FlowProps = {
  quotas: Quota[];
  today: string;
  preset: string | null;
  presetPackage: string | null;
  existing?: Quota;
  removals: QuotaRemoval[];
  linkFirst: boolean;
  startHours: number;
};

function QuotaFlow({ quotas, today, preset, presetPackage, existing, removals, linkFirst, startHours }: FlowProps) {
  const router = useRouter();
  const toast = useToast();
  const { run, undo, pending } = useMutate();
  const taken = quotas.map((q) => q.app);
  const [app, setApp] = useState<string | null>(preset);
  const [pkg, setPkg] = useState<string | null>(presetPackage);
  const [icon, setIcon] = useState<string | null>(null);
  // On the phone, a quota set on the website is linked to one of the phone's apps before it can count.
  const [linking, setLinking] = useState(linkFirst);
  const [custom, setCustom] = useState("");
  // Aggressive on purpose: a quota for an app whose quota was removed before can't be removed or raised.
  const removedBefore = !existing && app ? removals.findLast((r) => r.app.toLowerCase() === app.toLowerCase() || (!!pkg && r.package === pkg)) : undefined;
  // Coming back to an app: no more than it had before, or removing would be a way to raise it.
  const cap = existing?.strict ? startHours : removedBefore ? Math.max(MIN_HOURS, Math.round(removedBefore.monthlyMinutes / 60)) : MAX_HOURS;
  const [picked, setHours] = useState(startHours);
  const hours = Math.min(picked, cap);
  const strictNote = existing?.strict
    ? `You removed ${existing.app}'s quota once before, so this one can't be removed or raised. You can still lower it.`
    : removedBefore
      ? `Last time you removed ${app}'s quota, on ${shortDay(removedBefore.removedOn)}. This time it stays: once saved it can't be removed or raised. Pick a number you mean.`
      : null;
  const editing = !!preset && taken.some((t) => t.toLowerCase() === preset.toLowerCase());
  const month = monthKey(today);
  const daysLeft = daysInMonth(month) - Number(today.slice(8, 10)) + 1;
  // Raising never adds time to the month you're in; it starts on the 1st.
  const raising = !!existing && hours > startHours;
  const waiting = existing ? pendingRaise(existing, month) : null;
  const thisMonth = editing ? hours * 60 : prorate(hours * 60, today);

  const save = async () => {
    if (!app) return;
    const res = await run("saveQuota", { app, hours, today, ...(pkg ? { package: pkg } : {}) });
    if (!res.ok) return toast.fail(res.error);
    toast.say(raising ? `${app} goes up to ${hours}h on ${firstOfNextMonth(today)}` : `${app} has a budget: ${hours}h a month`);
    router.push("/quotas");
  };

  if (COUNTS_APPS && (!app || linking)) {
    return (
      <PhoneAppPicker
        title={linking ? `Which app is ${app}?` : "Pick an app"}
        quotas={quotas}
        allowPackage={presetPackage}
        onBack={() => (linking && !linkFirst ? setLinking(false) : router.push("/quotas"))}
        onPick={(a) => {
          if (!linking) setApp(a.name);
          setPkg(a.package);
          setIcon(a.icon);
          setLinking(false);
        }}
      />
    );
  }

  if (!app) {
    return (
      <main className="pt-safe flex min-h-dvh flex-col gap-4 px-5 md:mx-auto md:max-w-3xl pb-8">
        <Header onBack={() => router.push("/quotas")} title="Pick an app" />
        <PixelArt name="hours" loop className="mx-auto size-36" />
        <div className="flex flex-col gap-2 md:grid md:grid-cols-2">
          {KNOWN_APPS.map((a) => {
            const has = taken.some((t) => t.toLowerCase() === a.toLowerCase());
            return (
              <Button
                key={a}
                variant="secondary"
                size="lg"
                disabled={has}
                onClick={() => setApp(a)}
                className="!h-auto !min-h-[60px] !w-full !justify-start !px-3.5 row-button"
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
    <main className="pt-safe flex min-h-dvh flex-col gap-[18px] px-5 md:mx-auto md:min-h-0 md:max-w-xl md:pt-12 pb-[calc(28px+env(safe-area-inset-bottom))]">
      <Header onBack={() => (preset ? router.push("/quotas") : setApp(null))} title="Set a budget" />
      <div className="flex items-center gap-3">
        {icon ? <PhoneIcon icon={icon} className="size-11 rounded-xl" /> : <AppGlyph app={app} size={44} />}
        <span className="flex flex-col">
          <span className="text-lg font-bold">{app}</span>
          <span className="text-[13px] text-(--text-secondary)">{editing ? "Changing the monthly pool" : "A new monthly pool"}</span>
        </span>
      </div>
      {COUNTS_APPS && !pkg && (
        <Button variant="secondary" onClick={() => setLinking(true)} className="!justify-start">
          <Smartphone size={16} aria-hidden="true" />Pick {app} on this phone so Keizoku can count it
        </Button>
      )}
      <section className="flex flex-col items-center gap-3 rounded-(--radius-panel) border border-(--border) bg-(--surface) px-4 pt-4 pb-[18px]" aria-label="Monthly pool">
        <span className="flex items-center gap-0.5 text-[13px] text-(--text-secondary)">
          Monthly pool
          <HelpTip title="Monthly pool">One bucket of hours for the whole month, not a daily limit. Spend three hours on Sunday and none on Monday if you like. When it&apos;s empty the app locks until the 1st, and borrowing costs double.</HelpTip>
        </span>
        <WheelPicker value={hours} min={MIN_HOURS} max={cap} onChange={setHours} unit="hours" label="Hours per month" />
        <span className="text-sm text-(--text-secondary)">About {perDay(hours * 60, daysInMonth(month))} min a day, used however you like</span>
        <ChipGroup
          label="Quick picks"
          multiple={false}
          options={PRESETS}
          value={PRESETS.some((p) => p.value === String(hours)) ? [String(hours)] : []}
          onValueChange={(v) => v[0] && setHours(Number(v[0]))}
        />
      </section>
      {strictNote ? (
        <Alert tone="warning" title="This one stays">{strictNote}</Alert>
      ) : raising ? (
        <Alert tone="warning" title={`Starts on ${firstOfNextMonth(today)}`}>
          More time waits for next month. Until then {app} stays at {startHours}h. Lowering counts right away.
        </Alert>
      ) : waiting ? (
        <Alert tone="info" title={`Going up to ${formatMinutes(waiting)} on ${firstOfNextMonth(today)}`}>
          Saving {hours}h now cancels that.
        </Alert>
      ) : (
        <Alert tone="info" title="Tip">{poolAdvice(hours, null)}</Alert>
      )}
      {!editing && daysLeft < daysInMonth(month) && (
        <p className="text-[13px] leading-snug text-(--text-secondary)">
          This month has {daysLeft} days left, so it gets {formatMinutes(thisMonth)}. The full {hours}h starts on {firstOfNextMonth(today)}. Borrowing costs double.
        </p>
      )}
      <div className="mt-auto flex flex-col gap-2">
        <Button variant="accent" size="lg" onClick={save} loading={pending}>Save quota</Button>
        {existing && !existing.strict && (
          <ConfirmMorph
            label="Remove quota"
            prompt="Remove? The next one stays."
            confirmLabel="Remove"
            cancelLabel="Keep"
            pendingLabel="Removing"
            doneLabel="Removed"
            tone="danger"
            className="self-center"
            onConfirm={async () => {
              router.push("/quotas");
              const res = await run("deleteQuota", { id: existing.id, today });
              if (!res.ok) return toast.fail(res.error);
              const token = res.undo;
              toast.say(`${existing.app} has no limit now`, token ? { label: "Undo", run: () => void undo(token) } : undefined);
            }}
          />
        )}
      </div>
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

/** The phone's own apps, searchable, people's apps before system ones. Apps that already have a quota are shown but can't be picked. */
function PhoneAppPicker({ title, quotas, allowPackage, onBack, onPick }: {
  title: string;
  quotas: Quota[];
  allowPackage: string | null;
  onBack: () => void;
  onPick: (app: PhoneApp) => void;
}) {
  const [apps, setApps] = useState<PhoneApp[] | null>(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    void listPhoneApps().then(setApps);
  }, []);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (apps ?? []).filter((a) => !q || a.name.toLowerCase().includes(q));
  }, [apps, query]);
  const hasQuota = (a: PhoneApp) =>
    a.package !== allowPackage && quotas.some((q) => q.package === a.package || q.app.toLowerCase() === a.name.toLowerCase());

  return (
    <main className="pt-safe flex min-h-dvh flex-col gap-3 px-5 md:mx-auto md:max-w-3xl pb-8">
      <Header onBack={onBack} title={title} />
      <Input
        label="Search your apps"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Instagram, YouTube…"
        labelAccessory={<Search size={14} className="ml-1 text-(--text-muted)" aria-hidden="true" />}
      />
      {apps === null ? (
        <p className="py-8 text-center text-sm text-(--text-secondary)">Finding your apps…</p>
      ) : shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-(--text-secondary)">No app called &ldquo;{query}&rdquo; on this phone.</p>
      ) : (
        <ul className="flex flex-col gap-1 md:grid md:grid-cols-2">
          {shown.map((a) => {
            const has = hasQuota(a);
            return (
              <li key={a.package}>
                <button
                  type="button"
                  disabled={has}
                  onClick={() => onPick(a)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left active:bg-(--surface-muted) disabled:opacity-50"
                >
                  <PhoneIcon icon={a.icon} className="size-10 flex-none rounded-[11px]" />
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{a.name}</span>
                  {has ? <Badge size="sm" pill>Has a quota</Badge> : <ChevronRight size={18} className="flex-none text-(--text-muted)" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

/** An app's icon as the phone drew it (a small PNG from Android), so next/image has nothing to optimise. */
function PhoneIcon({ icon, className }: { icon: string; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`data:image/png;base64,${icon}`} alt="" className={className} loading="lazy" />;
}
