/**
 * Today's ring: the same open-bottomed circle as uiarc's gauge, broken into one piece per habit. Pieces light
 * up clockwise as habits get done, in whatever order.
 */
const RADIUS = 42;
const START = -135;
const SPAN = 270;

const at = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(50 + RADIUS * Math.sin(a)).toFixed(3)} ${(50 - RADIUS * Math.cos(a)).toFixed(3)}`;
};

export function DayRing({ done, total, easy }: { done: number; total: number; easy: boolean }) {
  // Many habits: thinner pieces, so the breaks between them still show.
  const stroke = total > 10 ? 5 : 8;
  // Round ends stick out by half the stroke on each side, so the break allows for both plus some air.
  const cap = ((stroke / 2 / RADIUS) * 180) / Math.PI;
  const gap = cap * 2 + (total > 10 ? 3 : 5);
  const piece = (SPAN - gap * (total - 1)) / total;
  return (
    <div className="relative mx-auto w-[184px]" role="img" aria-label={`${done} of ${total} habits done today`}>
      <svg viewBox="0 0 100 90" className="block w-full" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => {
          const from = START + i * (piece + gap);
          return (
            <path
              key={i}
              d={`M ${at(from)} A ${RADIUS} ${RADIUS} 0 ${piece > 180 ? 1 : 0} 1 ${at(from + piece)}`}
              fill="none"
              strokeWidth={stroke}
              strokeLinecap="round"
              className="transition-[stroke] duration-300 motion-reduce:transition-none"
              style={{ stroke: i >= done ? "var(--surface-muted)" : easy ? "var(--warning)" : "var(--accent)" }}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-3" aria-hidden="true">
        <span className="text-[44px] leading-none font-bold tracking-tight tabular-nums">
          {done}
          <span className="text-(--text-muted)">/{total}</span>
        </span>
        <span className="mt-1.5 text-[13px] text-(--text-secondary)">{easy ? "easy day" : "done today"}</span>
      </div>
    </div>
  );
}
