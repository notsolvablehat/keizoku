"use client";
import { useMemo } from "react";
import { useToastStack } from "./arc/toast-stack/toast-stack";

/**
 * Keizoku's toasts, shown by uiarc's ToastStack (mounted in Providers, above the dock).
 * `say` confirms something that happened, with an optional action such as Undo; `fail` says what went wrong.
 */
export function useToast() {
  const { toast } = useToastStack();
  return useMemo(
    () => ({
      say: (title: string, action?: { label: string; run: () => void }) =>
        void toast({ type: "success", title, action: action && { label: action.label, onClick: () => action.run() } }),
      fail: (title: string) => void toast({ type: "error", title }),
    }),
    [toast],
  );
}
