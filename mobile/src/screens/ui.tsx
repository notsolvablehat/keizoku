import { ChevronLeft, ChevronRight, type PixelIcon } from "@/components/pixel/icons";
import { useNavigate } from "react-router";
import { Switch } from "@/components/arc/switch/switch";

/**
 * Building blocks for the app's own screens (intro, sign-in, storage, settings), laid out like a native
 * app: each screen fills the phone, clear of the status bar and the gesture bar, with its main buttons
 * pinned at the bottom where a thumb reaches them.
 */

const SAFE_TOP = "pt-[env(safe-area-inset-top,0px)]";
const SAFE_BOTTOM = "pb-[max(env(safe-area-inset-bottom,0px),20px)]";

export function NativeScreen({
  back,
  onBack,
  left,
  top,
  footer,
  children,
}: {
  /** Where the back arrow goes; -1 for the previous screen. No arrow when left out (and no onBack). */
  back?: string | -1;
  /** Runs when the back arrow is tapped, before going `back`; alone, it handles the arrow itself. */
  onBack?: () => void | Promise<void>;
  left?: React.ReactNode;
  top?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const goBack = async () => {
    await onBack?.();
    if (back === -1) void navigate(-1);
    else if (back) void navigate(back);
  };
  return (
    <div className={`fixed inset-0 z-40 flex flex-col bg-(--background) text-(--foreground) ${SAFE_TOP}`}>
      <div className="flex h-14 flex-none items-center justify-between px-3">
        {back !== undefined || onBack ? (
          <button
            type="button"
            onClick={() => void goBack()}
            aria-label="Back"
            className="grid size-11 place-items-center rounded-full active:bg-(--surface-muted)"
          >
            <ChevronLeft size={26} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : (
          <div className="px-3">{left}</div>
        )}
        {top}
      </div>
      <div
        className={`flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-6 ${footer ? "" : "pb-[calc(env(safe-area-inset-bottom,0px)+16px)]"}`}
      >
        {children}
      </div>
      {footer && <div className={`flex-none px-6 pt-3 ${SAFE_BOTTOM}`}>{footer}</div>}
    </div>
  );
}

export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: React.ReactNode }) {
  return (
    <div className="mt-2 mb-6">
      <h1 className="text-[30px] leading-[1.12] font-bold tracking-tight text-balance">{title}</h1>
      {subtitle && <p className="mt-2.5 text-[15px] leading-normal text-pretty text-(--text-secondary)">{subtitle}</p>}
    </div>
  );
}

/** A full-screen page for the app's own flows: back arrow, large title, content. */
export function Screen({
  title,
  subtitle,
  back,
  onBack,
  footer,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  back?: string | -1;
  onBack?: () => void | Promise<void>;
  footer?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <NativeScreen back={back} onBack={onBack} footer={footer}>
      <ScreenTitle title={title} subtitle={subtitle} />
      <div className="flex flex-col gap-3 pb-8">{children}</div>
    </NativeScreen>
  );
}

/** The quiet text link under a screen's main button. */
export function FooterLink({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-1 block w-full py-3.5 text-center text-[15px] text-(--text-secondary) active:text-(--foreground)">
      {children}
    </button>
  );
}

/** A large tappable row: icon, title, one line of explanation. */
export function Choice({
  icon: Icon,
  title,
  children,
  onClick,
  disabled,
}: {
  icon: PixelIcon;
  title: string;
  children?: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3.5 rounded-2xl border border-(--border) bg-(--surface) p-4 text-left transition-colors active:bg-(--surface-muted) disabled:opacity-60"
    >
      <span className="grid size-10 flex-none place-items-center rounded-full bg-(--surface-muted)">
        <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="text-[15px] font-medium">{title}</span>
        {children && <span className="text-[13px] leading-normal text-(--text-secondary)">{children}</span>}
      </span>
      <ChevronRight size={18} className="flex-none text-(--text-muted)" aria-hidden="true" />
    </button>
  );
}

/** One choice in a sheet, drawn as a radio card. */
export function OptionCard({
  selected,
  onSelect,
  icon: Icon,
  title,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: PixelIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-start gap-3.5 rounded-2xl border-[1.5px] bg-(--background) p-4 text-left transition-colors ${
        selected ? "border-(--accent)" : "border-(--border)"
      }`}
    >
      <Icon size={20} strokeWidth={1.75} className={`mt-px flex-none ${selected ? "text-(--accent)" : "text-(--text-secondary)"}`} aria-hidden="true" />
      <span className="flex-1">
        <span className="block text-[16px] font-medium">{title}</span>
        <span className="mt-1 block text-[13px] leading-[1.45] text-(--text-muted)">{children}</span>
      </span>
      <span
        aria-hidden="true"
        className={`mt-0.5 size-5 flex-none rounded-full ${selected ? "border-[6px] border-(--accent)" : "border-2 border-(--border-strong)"}`}
      />
    </button>
  );
}

/** An on/off row, as in Android settings, with uiarc's switch. */
export function SwitchRow({
  title,
  detail,
  checked,
  onChange,
  disabled,
}: {
  title: string;
  detail?: React.ReactNode;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={`flex w-full items-center gap-4 py-3.5 ${disabled ? "opacity-50" : ""}`}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{title}</span>
        {detail && <span className="mt-0.5 block text-[13px] leading-snug text-(--text-muted)">{detail}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={title} />
    </label>
  );
}

/** A plain settings row that opens something. */
export function LinkRow({ icon: Icon, title, detail, onClick, disabled }: { icon: PixelIcon; title: string; detail?: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="flex w-full items-center gap-3.5 py-3.5 text-left disabled:opacity-50">
      <Icon size={19} strokeWidth={1.75} className="flex-none text-(--text-secondary)" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{title}</span>
        {detail && <span className="mt-0.5 block text-[13px] leading-snug text-(--text-muted)">{detail}</span>}
      </span>
      <ChevronRight size={18} className="flex-none text-(--text-muted)" aria-hidden="true" />
    </button>
  );
}

/** A titled group of settings rows. */
export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-7">
      <h2 className="mb-1 text-[13px] font-medium tracking-wide text-(--text-muted) uppercase">{title}</h2>
      <div className="divide-y divide-(--border)">{children}</div>
    </section>
  );
}

/** What a backup holds, shown before and after copying, so the person sees everything arrived. */
export function Counts({ c }: { c: { habits: number; checkIns: number; focusSessions: number; quotas: number } }) {
  const rows: [string, number][] = [
    ["Habits", c.habits],
    ["Days ticked", c.checkIns],
    ["Focus sessions", c.focusSessions],
    ["App limits", c.quotas],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-xl bg-(--surface-muted) px-4 py-3 text-[13px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between">
          <dt className="text-(--text-secondary)">{k}</dt>
          <dd className="font-medium tabular-nums">{v.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
  );
}
