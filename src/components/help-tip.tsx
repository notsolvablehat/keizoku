"use client";
import { CircleHelp } from "@/components/pixel/icons";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "./arc/popover/popover";

/** A (?) beside a label that opens a short note (uiarc Popover). Esc or a tap outside closes it. */
export function HelpTip({ title, label, dismiss, children }: { title: string; label?: string; /** A closing button, such as "Got it". */ dismiss?: string; children: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={label ?? `What is ${title.toLowerCase()}?`}
        className="-my-2 inline-grid size-8 place-items-center rounded-full text-(--text-muted) hover:text-(--foreground) data-[state=open]:text-(--foreground)"
      >
        <CircleHelp size={16} strokeWidth={1.75} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent className="flex w-[min(18rem,calc(100vw-40px))] flex-col gap-1">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-[13px] leading-normal text-(--text-secondary)">{children}</span>
        {dismiss && <PopoverClose className="-mb-2 flex min-h-11 items-center self-start text-sm font-semibold">{dismiss}</PopoverClose>}
      </PopoverContent>
    </Popover>
  );
}
