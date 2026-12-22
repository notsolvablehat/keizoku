import type { ReactNode } from "react";
import { SproutMark } from "@/components/icons";

/** The password pages' frame, the same look as the sign-in form (components/screens/auth-form.tsx). */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="pt-safe mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6 pb-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <SproutMark size={72} />
        <h1 className="text-[28px] font-bold tracking-tight">{title}</h1>
        <p className="text-[15px] text-(--text-secondary)">{subtitle}</p>
      </div>
      {children}
    </main>
  );
}
