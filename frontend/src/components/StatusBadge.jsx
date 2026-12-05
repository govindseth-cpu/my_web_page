const STATUS_CONFIG = {
  planned: { label: 'Planned', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  pending: { label: 'Pending', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  approved: { label: 'Approved', cls: 'bg-violet-500/20 text-violet-300 border-violet-500/40' },
  executing: { label: 'Executing', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40 animate-pulse' },
  running: { label: 'Running', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40 animate-pulse' },
  completed: { label: 'Completed', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  success: { label: 'Success', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  retrying: { label: 'Retrying', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  replanned: { label: 'Replanned', cls: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40' },
  failed: { label: 'Failed', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  simulated_failure: {
    label: 'Simulated Failure',
    cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  },
};

const PRIORITY_CONFIG = {
  low: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  medium: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  high: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  critical: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

export function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || {
    label: status || 'Unknown',
    cls: 'bg-slate-700/40 text-slate-300 border-slate-600',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const cls = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.medium;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider border ${cls}`}
    >
      {priority || 'medium'}
    </span>
  );
}

