"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { todayISO } from "@/lib/dates";
import type { MutationResult } from "@/core/mutations";
import type { AppState } from "@/lib/types";
import type { MutationInput, MutationName } from "@/lib/validate";
import { cachedState, fetchState, sendMutation } from "@/data/source";

export type { MutationResult };

export const STATE_KEY = ["state"] as const;
const WRITES = ["write"] as const;

export function mutate<N extends MutationName>(name: N, input: MutationInput<N>): Promise<MutationResult> {
  return sendMutation(name, input);
}

/** Everything on screen comes from this one query; it refetches when the day changes or the app returns. */
export function useAppState() {
  const today = todayISO();
  return useQuery<AppState>({
    queryKey: [...STATE_KEY, today],
    queryFn: ({ signal }) => fetchState(today, signal),
    // The app draws last launch's Today at once while its database wakes up; the website has none.
    placeholderData: () => cachedState(today),
    staleTime: 15_000,
  });
}

/** Whether applyLocal already shows this write's result, so nobody has to wait for the reload after it. */
const showsAtOnce = (name: MutationName, input: unknown) =>
  ["checkIn", "undoCheckIn", "setFloorDay", "reorderHabits", "archiveHabit", "deleteQuota", "closeGoal"].includes(name) ||
  ((name === "saveHabit" || name === "saveGoal") && !!(input as { id?: string }).id);

/** Instant feedback for the taps people make most; the server's answer replaces it. */
export function applyLocal<N extends MutationName>(s: AppState, name: N, input: MutationInput<N>): AppState {
  switch (name) {
    case "checkIn": {
      const i = input as MutationInput<"checkIn">;
      return { ...s, checks: [...s.checks.filter((c) => !(c.habitId === i.habitId && c.date === i.date)), i] };
    }
    case "undoCheckIn": {
      const i = input as MutationInput<"undoCheckIn">;
      return { ...s, checks: s.checks.filter((c) => !(c.habitId === i.habitId && c.date === i.date)) };
    }
    case "setFloorDay": {
      const i = input as MutationInput<"setFloorDay">;
      const rest = s.floorDays.filter((d) => d !== i.date);
      return { ...s, floorDays: i.on ? [...rest, i.date] : rest };
    }
    case "reorderHabits": {
      const i = input as MutationInput<"reorderHabits">;
      const at = new Map(i.ids.map((id, k) => [id, k]));
      return { ...s, habits: s.habits.map((h) => (at.has(h.id) ? { ...h, position: at.get(h.id)! } : h)) };
    }
    case "archiveHabit": {
      const i = input as MutationInput<"archiveHabit">;
      return {
        ...s,
        habits: s.habits.map((h) => (h.id === i.id && !h.fixed ? { ...h, archivedOn: i.today } : h)),
        checks: s.checks.filter((c) => !(c.habitId === i.id && c.date >= i.today)),
      };
    }
    case "saveHabit": {
      const i = input as MutationInput<"saveHabit">;
      const set = { full: i.full, min: i.min, days: i.days, reminder: i.reminder, focus: i.focus, ...(i.goalId !== undefined ? { goalId: i.goalId } : {}) };
      return { ...s, habits: s.habits.map((h) => (h.id === i.id ? { ...h, ...set, name: h.fixed ? h.name : i.name.trim() } : h)) };
    }
    case "saveGoal": {
      const i = input as MutationInput<"saveGoal">;
      return { ...s, goals: s.goals.map((g) => (g.id === i.id ? { ...g, name: i.name.trim(), endsOn: i.endsOn } : g)) };
    }
    case "closeGoal": {
      const i = input as MutationInput<"closeGoal">;
      return { ...s, goals: s.goals.map((g) => (g.id === i.id ? { ...g, outcome: i.outcome, closedOn: i.today } : g)) };
    }
    case "deleteQuota": {
      const i = input as MutationInput<"deleteQuota">;
      return { ...s, quotas: s.quotas.filter((q) => q.id !== i.id || q.strict) };
    }
    default:
      return s;
  }
}

export function useMutate() {
  const qc = useQueryClient();
  const m = useMutation({
    mutationKey: WRITES,
    mutationFn: ({ name, input }: { name: MutationName; input: MutationInput<MutationName> }) => mutate(name, input as never),
    onMutate: async ({ name, input }) => {
      await qc.cancelQueries({ queryKey: STATE_KEY });
      const snapshots = qc.getQueriesData<AppState>({ queryKey: STATE_KEY });
      for (const [k, v] of snapshots) if (v) qc.setQueryData(k, applyLocal(v, name, input));
      return { snapshots };
    },
    onSuccess: (res, _v, ctx) => {
      if (!res.ok) for (const [k, v] of ctx?.snapshots ?? []) qc.setQueryData(k, v);
    },
    onError: (_e, _v, ctx) => {
      for (const [k, v] of ctx?.snapshots ?? []) qc.setQueryData(k, v);
    },
    onSettled: (_r, _e, { name, input }) => {
      // Another write is still on its way: reloading now would briefly bring back what it changed. It reloads when it's done.
      if (qc.isMutating({ mutationKey: WRITES }) > 1) return;
      const reload = qc.invalidateQueries({ queryKey: STATE_KEY });
      if (!showsAtOnce(name, input)) return reload;
    },
  });
  const { mutateAsync } = m;
  const run = useCallback(
    <N extends MutationName>(name: N, input: MutationInput<N>) =>
      mutateAsync({ name, input: input as MutationInput<MutationName> }).catch(
        (e: Error): MutationResult => ({ ok: false, error: e.message || "Something went wrong." }),
      ),
    [mutateAsync],
  );
  /** Reverses a write with the `undo` token it returned (the toast's Undo button). */
  const undo = useCallback(
    async (token: string): Promise<MutationResult> => {
      const res = await sendMutation("undo", { token }).catch(
        (e: Error): MutationResult => ({ ok: false, error: e.message || "Something went wrong." }),
      );
      await qc.invalidateQueries({ queryKey: STATE_KEY });
      return res;
    },
    [qc],
  );
  return { run, undo, pending: m.isPending };
}
