import { useEffect, useMemo, useState } from "react";
import { BellRing } from "lucide-react";
import { BottomSheet } from "@/components/arc/bottom-sheet/bottom-sheet";
import { Button } from "@/components/arc/button/button";
import { useAppState } from "@/data/client";
import { activeHabits, currentStreak, dayProgress, indexChecks } from "@/lib/habits";
import { settings, useSettings } from "../settings-store";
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
    void updateWidget({ done: p.done, total: p.total, streak: currentStreak(data.habits, idx, data.today), floor: data.floorDays.includes(data.today) });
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
