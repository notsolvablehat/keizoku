"use client";
import { ArrowLeft, Check, ChevronRight, Flag, Plus } from "@/components/pixel/icons";
import { useState } from "react";
import { useMutate } from "@/data/client";
import type { ISODate } from "@/lib/dates";
import { daysLeft, endOf, habitsOf, isWaiting, openGoals, type Span } from "@/lib/goals";
import type { AppState, Goal, Habit } from "@/lib/types";
import { BottomSheet } from "../arc/bottom-sheet/bottom-sheet";
import { Button } from "../arc/button/button";
import { ConfirmMorph } from "../arc/confirm-morph/confirm-morph";
import { Input } from "../arc/input/input";
import { useToast } from "../toast";
import { SpanPicker } from "./span-picker";

/** "Run", "Run and Stretch", "Run, Stretch and Read" */
export const listNames = (habits: Habit[]) => {
  const names = habits.map((h) => h.name);
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
};

export const goalSub = (g: Goal, habits: Habit[], today: ISODate) => {
  const mine = habitsOf(g, habits);
  return `${daysLeft(g, today)}${mine.length ? `, with ${listNames(mine)}` : ""}`;
};

/** Name and length, then "Set this goal". Saves the goal and hands back its id. */
function NewGoalForm({ today, onDone }: { today: ISODate; onDone: (id: string, name: string) => void }) {
  const { run, pending } = useMutate();
  const toast = useToast();
  const [name, setName] = useState("");
  const [span, setSpan] = useState<Span>({ count: 3, unit: "months" });
  const [shown, setShown] = useState(false);
  const save = async () => {
    setShown(true);
    if (!name.trim() || pending) return;
    const res = await run("saveGoal", { name, endsOn: endOf(today, span), today });
    if (!res.ok || !res.id) return toast.fail(res.ok ? "Something went wrong." : res.error);
    onDone(res.id, name.trim());
  };
  return (
    <form className="flex flex-col gap-5 pb-2" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); void save(); }} noValidate>
      <Input
        label="What are you working towards?"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Run a 10k, Finish the course"
        maxLength={60}
        error={shown && !name.trim() ? "Give your goal a name." : undefined}
      />
      <SpanPicker label="How long will you give it?" today={today} value={span} onChange={setSpan} />
      <Button type="submit" variant="accent" size="lg" loading={pending}>Set this goal</Button>
    </form>
  );
}

export function NewGoalSheet({ open, onOpenChange, today, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; today: ISODate; onDone: (id: string, name: string) => void }) {
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="New goal" detents={[0.92]}>
      <NewGoalForm today={today} onDone={onDone} />
    </BottomSheet>
  );
}

/** The habit form's row: a dashed "Link it to a goal", or the goal it's linked to. Tapping opens the picker. */
export function GoalLinkRow({ goal, data, onOpen }: { goal: Goal | undefined; data: AppState; onOpen: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center justify-between text-sm font-medium">
        Towards a goal
        <span className="text-xs font-normal text-(--text-muted)">Optional</span>
      </span>
      <button
        type="button"
        onClick={onOpen}
        className={`flex min-h-14 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left active:bg-(--surface-muted) ${goal ? "border border-(--border) bg-(--surface)" : "border border-dashed border-(--border-strong)"}`}
      >
        <Flag size={20} className="flex-none" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{goal?.name ?? "Link it to a goal"}</span>
          {goal && <span className="block truncate text-[13px] text-(--text-secondary)">{goalSub(goal, data.habits, data.today)}</span>}
        </span>
        <ChevronRight size={18} className="flex-none text-(--text-muted)" aria-hidden="true" />
      </button>
    </div>
  );
}

/** "Which goal is this for?": the open goals, a new one, or none. */
export function GoalPickerSheet({ open, onOpenChange, data, value, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; data: AppState; value: string | null; onPick: (id: string | null) => void }) {
  // A goal whose time is up waits for its answer first.
  const goals = openGoals(data.goals).filter((g) => g.id === value || !isWaiting(g, data.today));
  const [creating, setCreating] = useState(false);
  const pick = (id: string | null) => {
    onPick(id);
    onOpenChange(false);
    setCreating(false);
  };
  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) setCreating(false);
  };
  // With no goals yet there's nothing to choose from: go straight to making one.
  const making = creating || goals.length === 0;
  return (
    <BottomSheet open={open} onOpenChange={close} title={making ? "New goal" : "Which goal is this for?"} detents={[0.92]}>
      {making ? (
        <>
          {goals.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setCreating(false)} className="!mb-2 !self-start">
              <ArrowLeft size={16} aria-hidden="true" />Your goals
            </Button>
          )}
          <NewGoalForm today={data.today} onDone={pick} />
        </>
      ) : (
        <div className="flex flex-col gap-2 pb-2">
          {goals.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={g.id === value}
              onClick={() => pick(g.id)}
              className={`flex min-h-[60px] items-center gap-3 rounded-xl border px-4 py-2.5 text-left active:bg-(--surface-muted) ${g.id === value ? "border-(--accent)" : "border-(--border)"}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{g.name}</span>
                <span className="block truncate text-[13px] text-(--text-secondary)">{goalSub(g, data.habits, data.today)}</span>
              </span>
              {g.id === value && <Check size={20} className="flex-none text-(--accent)" aria-hidden="true" />}
            </button>
          ))}
          <Button variant="secondary" size="lg" onClick={() => setCreating(true)}>
            <Plus size={18} aria-hidden="true" />New goal
          </Button>
          <Button variant="ghost" size="lg" onClick={() => pick(null)}>No goal, I just want the habit</Button>
        </div>
      )}
    </BottomSheet>
  );
}

/** Renaming a goal, or letting it go before its date. */
export function EditGoalSheet({ open, onOpenChange, goal, today, onDrop }: { open: boolean; onOpenChange: (o: boolean) => void; goal: Goal; today: ISODate; onDrop: () => Promise<void> }) {
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Edit goal" detents={[0.7]}>
      <EditGoalForm goal={goal} today={today} onSaved={() => onOpenChange(false)} onDrop={onDrop} />
    </BottomSheet>
  );
}

function EditGoalForm({ goal, today, onSaved, onDrop }: { goal: Goal; today: ISODate; onSaved: () => void; onDrop: () => Promise<void> }) {
  const { run, pending } = useMutate();
  const toast = useToast();
  const [name, setName] = useState(goal.name);
  const save = async () => {
    if (!name.trim() || pending) return;
    const res = await run("saveGoal", { id: goal.id, name, endsOn: goal.endsOn, today });
    if (!res.ok) return toast.fail(res.error);
    onSaved();
  };
  return (
    <form className="flex flex-col gap-4 pb-2" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
      <Input label="Goal" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} error={name.trim() ? undefined : "Give your goal a name."} />
      <Button type="submit" variant="accent" size="lg" loading={pending}>Save changes</Button>
      <ConfirmMorph
        label="Let this goal go"
        prompt="Let it go? Its habits stay."
        confirmLabel="Let go"
        cancelLabel="Keep"
        pendingLabel="Saving"
        doneLabel="Let go"
        tone="danger"
        onConfirm={onDrop}
        className="self-center"
      />
    </form>
  );
}

/** A new date for a goal, counted from today. */
export function GoalDateSheet({ open, onOpenChange, goal, today }: { open: boolean; onOpenChange: (o: boolean) => void; goal: Goal; today: ISODate }) {
  const { run, pending } = useMutate();
  const toast = useToast();
  const [span, setSpan] = useState<Span>({ count: 1, unit: "months" });
  const save = async () => {
    const res = await run("saveGoal", { id: goal.id, name: goal.name, endsOn: endOf(today, span), today });
    if (!res.ok) return toast.fail(res.error);
    onOpenChange(false);
    toast.say("New date saved");
  };
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Change the date" description={`Pick how much longer to give ${goal.name}, starting today.`} detents={[0.92]}>
      <div className="flex flex-col gap-5 pb-2">
        <SpanPicker label="How long from today?" today={today} value={span} onChange={setSpan} />
        <Button variant="accent" size="lg" loading={pending} onClick={() => void save()}>Save the new date</Button>
      </div>
    </BottomSheet>
  );
}

/** Adding a habit to a goal: one they already have, or a new one. */
export function AddHabitSheet({ open, onOpenChange, goal, data, onNew }: { open: boolean; onOpenChange: (o: boolean) => void; goal: Goal; data: AppState; onNew: () => void }) {
  const { run, undo } = useMutate();
  const toast = useToast();
  const taken = new Set(openGoals(data.goals).map((g) => g.id));
  const free = data.habits.filter((h) => !h.archivedOn && !(h.goalId && taken.has(h.goalId))).sort((a, b) => a.position - b.position);
  const link = async (h: Habit) => {
    onOpenChange(false);
    const res = await run("saveHabit", { id: h.id, name: h.name, full: h.full, min: h.min, days: h.days, reminder: h.reminder, focus: h.focus, goalId: goal.id, today: data.today });
    if (!res.ok) return toast.fail(res.error);
    const token = res.undo;
    toast.say(`${h.name} counts toward ${goal.name}`, token ? { label: "Undo", run: () => void undo(token) } : undefined);
  };
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Add a habit to this goal" description="Days you already did it since the goal began count too." detents={[0.8]}>
      <div className="flex flex-col gap-2 pb-2">
        {free.map((h) => (
          <button key={h.id} type="button" onClick={() => void link(h)} className="flex min-h-[56px] items-center gap-3 rounded-xl border border-(--border) px-4 py-2.5 text-left active:bg-(--surface-muted)">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{h.name}</span>
              <span className="block truncate text-[13px] text-(--text-secondary)">{h.full ?? h.min}</span>
            </span>
            <Plus size={18} className="flex-none text-(--text-muted)" aria-hidden="true" />
          </button>
        ))}
        <Button variant="secondary" size="lg" onClick={onNew}><Plus size={18} aria-hidden="true" />New habit</Button>
      </div>
    </BottomSheet>
  );
}
