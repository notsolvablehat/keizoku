"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { ToastStack, ToastStackProvider } from "./arc/toast-stack/toast-stack";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } } }),
  );
  return (
    <QueryClientProvider client={client}>
      <ToastStackProvider duration={4500}>
        {children}
        <ToastStack position="bottom-center" className="keizoku-toasts" hotkey={false} />
      </ToastStackProvider>
    </QueryClientProvider>
  );
}
