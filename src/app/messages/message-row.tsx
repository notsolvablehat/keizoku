"use client";

import { ChevronDown } from "@/components/pixel/icons";
import { useTransition } from "react";
import { setMessageRead } from "@/server/messages";

export type MessageRowData = {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  source: string;
  when: string;
  hasAccount: boolean;
  unread: boolean;
};

/** One message as a single thin row; opening it shows the full message and marks it read. */
export function MessageRow({ m }: { m: MessageRowData }) {
  const [, start] = useTransition();
  const toggleRead = (read: boolean) => start(() => setMessageRead(m.id, read));
  return (
    <details
      className="group min-w-0 rounded-[14px] border border-(--border) bg-(--surface) open:border-(--border-strong)"
      onToggle={(e) => {
        if ((e.currentTarget as HTMLDetailsElement).open && m.unread) toggleRead(true);
      }}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span
          aria-label={m.unread ? "Unread" : undefined}
          className={`size-2 flex-none rounded-full ${m.unread ? "bg-(--accent)" : "bg-transparent"}`}
        />
        <span className={`w-36 flex-none truncate text-sm ${m.unread ? "font-semibold text-(--foreground)" : "text-(--text-secondary)"}`}>
          {m.name}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-(--text-muted)">
          <span className="mr-2 text-(--text-secondary)">{m.topic}</span>{m.message}
        </span>
        <span className="flex-none text-xs text-(--text-muted) max-sm:hidden">{m.when}</span>
        <ChevronDown size={16} className="flex-none text-(--text-muted) transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-(--border) px-4 pt-3 pb-4 text-sm">
        <div className="text-(--text-muted)">
          <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to Keizoku")}`}>{m.email}</a>, {m.when}, from the {m.source}
          {m.hasAccount ? ", has an account" : ""}
        </div>
        <p className="my-3! text-[15px] whitespace-pre-wrap text-(--foreground)">{m.message}</p>
        <button type="button" onClick={() => toggleRead(!m.unread)} className="min-h-11 text-sm text-(--foreground) underline underline-offset-2">
          {m.unread ? "Mark read" : "Mark unread"}
        </button>
      </div>
    </details>
  );
}
