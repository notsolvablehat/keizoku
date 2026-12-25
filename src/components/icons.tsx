/**
 * Keizoku's own mark. Every other icon is Lucide (lucide-react), the set uiarc's components draw.
 */
export function SproutMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="18 18 64 64" role="img" aria-label="Keizoku">
      <g transform="translate(0 -2)">
        <path d="M28 80q22-12 44 0z" fill="var(--border-strong)" />
        <path d="M50 75V50" stroke="var(--foreground)" strokeWidth="6" strokeLinecap="round" />
        <path d="M50 58c-14 0-22-10-22-22 12 0 22 8 22 22z" fill="var(--foreground)" />
        <path d="M50 52c0-16 10-26 24-26 0 14-10 26-24 26z" fill="var(--accent)" />
      </g>
    </svg>
  );
}
