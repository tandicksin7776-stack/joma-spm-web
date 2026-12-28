"use client";

interface ScoreRingProps {
  value: number;
  total: number;
  label: string;
  size?: number;
}

export function ScoreRing({ value, total, label, size = 92 }: ScoreRingProps) {
  const frac = total > 0 ? Math.max(0, Math.min(1, value / total)) : 0;
  const pct = Math.round(frac * 100);
  const stroke = 9;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - frac);
  const color =
    frac >= 0.8 ? "#16a34a" : frac >= 0.5 ? "#4f46e5" : frac > 0 ? "#d97706" : "#cbd5e1";

  return (
    <div
      className="relative flex-none select-none"
      style={{ width: size, height: size }}
      aria-label={`${pct}% (${label})`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="#ffffff"
          stroke="#e2e8f0"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        <span className="font-display text-xl font-extrabold text-slate-900">{pct}%</span>
        <span className="mt-0.5 text-[11px] font-bold text-slate-500">{label}</span>
      </div>
    </div>
  );
}
