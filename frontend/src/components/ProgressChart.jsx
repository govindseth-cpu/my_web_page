export function ProgressChart({ completed = 0, pending = 0, failed = 0, replanned = 0 }) {
  const total = completed + pending + failed + replanned;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { label: 'Completed', value: completed, color: '#10b981', barCls: 'bg-emerald-500' },
    { label: 'Pending / Approved', value: pending, color: '#8b5cf6', barCls: 'bg-violet-500' },
    { label: 'Replanned', value: replanned, color: '#d946ef', barCls: 'bg-fuchsia-500' },
    { label: 'Failed', value: failed, color: '#f43f5e', barCls: 'bg-rose-500' },
  ];

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-8">
      <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
        <svg className="w-40 h-40 -rotate-90" viewBox="0 0 140 140">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="transparent"
            stroke="rgba(148, 163, 184, 0.14)"
            strokeWidth="14"
          />
          {total > 0 &&
            segments.map((seg) => {
              if (seg.value === 0) return null;
              const segLen = (seg.value / total) * circumference;
              const dashArray = `${segLen} ${circumference - segLen}`;
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += segLen;
              return (
                <circle
                  key={seg.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="transparent"
                  stroke={seg.color}
                  strokeWidth="14"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  className="transition-all duration-700"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold text-white">{completionPct}%</span>
          <span className="text-xs text-slate-400 font-medium">Completed</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-3">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div key={seg.label}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">{seg.label}</span>
                <span className="text-slate-400 font-mono">
                  {seg.value} ({pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800/80 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${seg.barCls}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

