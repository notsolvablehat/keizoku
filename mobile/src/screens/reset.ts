import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { clearSnapshot } from "../data/snapshot";

/** Forgets every loaded screen's data, so switching between phone and account never shows the other's. */
export function useResetData() {
  const qc = useQueryClient();
  return useCallback(() => {
    clearSnapshot();
    qc.clear();
  }, [qc]);
}
