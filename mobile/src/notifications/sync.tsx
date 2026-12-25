import { App } from "@capacitor/app";
import { useEffect, useMemo, useRef, useState } from "react";
import { BellRing } from "@/components/pixel/icons";
import { BottomSheet } from "@/components/arc/bottom-sheet/bottom-sheet";
import { Button } from "@/components/arc/button/button";
import { useAppState, useMutate } from "@/data/client";
import { activeHabits, currentStreak, dayProgress, indexChecks, todayList } from "@/lib/habits";
import { growthOf } from "@/components/day-garden";
import { settings, useSettings } from "../settings-store";
import { freshUsage, pushLimits, warnQuotas } from "../usage";
import { updateWidget } from "../widget";
import { askPermission, syncReminders } from "./schedule";

/**
 * Lives inside the signed-in pages. Whenever the data changes (a tick, an edit, the app coming back, a new
 * day), it re-plans reminders and redraws the widget. Once there are habits, it asks a single time whether
 * to turn reminders on; the answer is never asked for again (Settings has the switch).
 */
export function PhoneSync() {
  const { data } = useAppState();
  const { notify, loaded } = useSettings();
  useUsageSync(data);

  useEffect(() => {
    void settings.load();
  }, []);

  useEffect(() => {
    if (!data || !loaded) return;
    void syncReminders(data);
    const idx = indexChecks(data.checks);
    const active = activeHabits(data.habits);
    if (!active.length) return void updateWidget(null);
    const p = dayProgress(data.habits, idx, data.today);
    void updateWidget({ done: p.done, total: p.total, streak: currentStreak(data.habits, idx, data.today), floor: data.floorDays.includes(data.today), plants: todayList(data.habits, idx, data.today).map((r) => growthOf(r.kind)) });
  }, [data, loaded, notify.on, notify.reminders, notify.nudges]);

  const hasHabits = useMemo(() => (data ? activeHabits(data.habits).length > 0 : false), [data]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!loaded || notify.asked || !hasHabits) return;
    // A moment after Today settles, so it doesn't land on top of the first tap.
    // After the "joins the crew" toast has gone, so the two never sit on top of each other.
    const t = setTimeout(() => setOpen(true), 4500);
    return () => clearTimeout(t);
  }, [loaded, notify.asked, hasHabits]);

  const answer = async (yes: boolean) => {
    setOpen(false);
    const granted = yes ? await askPermission() : false;
    await settings.setNotify({ asked: true, on: granted });
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        if (!o && open) void answer(false);
      }}
      title="Want a nudge at your habit times?"
      description="Keizoku reminds you at each habit's time. If one slips, you get a friendly heads-up the next day. Everything is planned on this phone."
      detents={[0.42]}
    >
      <div className="flex flex-col gap-2 pt-2">
        <span className="mb-2 flex items-center gap-2 text-[13px] text-(--text-secondary)">
          <BellRing size={16} aria-hidden="true" /> You can change this any time in Settings.
        </span>
        <Button variant="accent" size="lg" onClick={() => void answer(true)}>
          Turn on reminders
        </Button>
        <Button variant="ghost" size="lg" onClick={() => void answer(false)}>
          Not now
        </Button>
      </div>
    </BottomSheet>
  );
}

/**
 * Counts quota apps' minutes from Android's records and saves the days that changed: whenever the data
 * loads and whenever the app comes back to the front. A save reloads the data, which finds nothing new.
 */
function useUsageSync(data: ReturnType<typeof useAppState>["data"]) {
  const { run } = useMutate();
  const busy = useRef(false);
  const latest = useRef(data);

  const sync = useRef(async () => {
    const current = latest.current;
    if (!current || busy.current) return;
    busy.current = true;
    try {
      const entries = await freshUsage(current);
      for (let i = 0; i < entries.length; i += 400) await run("recordUsage", { entries: entries.slice(i, i + 400) });
      // With nothing new to save, these numbers are current: hand them to the lock and the warnings.
      if (!entries.length) {
        await pushLimits(current);
        await warnQuotas(current);
      }
    } catch (err) {
      console.warn("Couldn't count app usage this time", err);
    } finally {
      busy.current = false;
    }
  });

  useEffect(() => {
    latest.current = data;
    if (data) void sync.current();
  }, [data]);

  useEffect(() => {
    const sub = App.addListener("resume", () => void sync.current());
    return () => void sub.then((s) => s.remove());
  }, []);
}
