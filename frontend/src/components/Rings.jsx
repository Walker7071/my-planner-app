import { useId } from 'react';

/**
 * Progress as rings, the first one outside. rings: [{ key, tone, share }], share 1 = goal met.
 * `thick` and `gap` are in hundredths of the width; children are shown in the middle.
 */
export default function Rings({ rings, label, thick = 8.6, gap = 1.7, className = '', children }) {
  const id = useId();
  return (
    <div className={`rings ${className}`}>
      <svg viewBox="0 0 100 100" role="img" aria-label={label}>
        <defs>
          {rings.map((r) => (
            <linearGradient key={r.key} id={id + r.key} data-tone={r.tone} x1="0" y1="0" x2="1" y2="1">
              <stop className="stop-1" /><stop offset="1" className="stop-2" />
            </linearGradient>
          ))}
        </defs>
        {rings.map((r, i) => {
          const circle = { cx: 50, cy: 50, r: 50 - thick / 2 - i * (thick + gap), strokeWidth: thick, pathLength: 100 };
          const share = Math.max(0, Math.min(1, r.share));
          return (
            <g key={r.key} data-tone={r.tone}>
              <circle className="track" {...circle} />
              {share > 0 && <circle className="arc" {...circle} stroke={`url(#${id}${r.key})`} strokeDasharray={`${share * 100} 100`} />}
            </g>
          );
        })}
      </svg>
      {children && <div className="rings-middle">{children}</div>}
    </div>
  );
}
