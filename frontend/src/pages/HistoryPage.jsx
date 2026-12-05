import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  History,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Loader2,
  Search,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { getApiErrorMessage, historyService } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';

export function HistoryPage() {
  const { showToast } = useToast();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [search, setSearch] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const list = await historyService.getHistory(30);
      setGoals(list);
      if (list.length > 0) setExpandedId(list[0].id);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load history');
      setErrorMsg(msg);
      showToast(msg, 'warning');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filtered = goals.filter((g) =>
    g.goal_text.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Task &amp; Execution History</h1>
          <p className="text-sm text-slate-400 mt-1">
            Review previous goals, approved task plans, tool execution traces, and final AI reports.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter goals..."
            className="w-full bg-navy-900/90 border border-slate-700/80 focus:border-violet-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white outline-none"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 flex items-center justify-between gap-3 text-sm text-rose-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={loadHistory}
            className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-16 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center space-y-3">
          <History className="w-10 h-10 text-violet-400 mx-auto" />
          <p className="text-base font-semibold text-white">No goal history found</p>
          <p className="text-sm text-slate-400">
            Create your first goal in the AI Agent Workspace to see persistent history here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((goal) => {
            const isOpen = expandedId === goal.id;
            return (
              <div key={goal.id} className="glass-card rounded-2xl overflow-hidden">
                <button
                  onClick={() => setExpandedId(isOpen ? null : goal.id)}
                  className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <StatusBadge status={goal.status} />
                      <span className="text-xs text-slate-400 font-mono">
                        {new Date(goal.created_at).toLocaleString()}
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-white truncate">
                      {goal.goal_text}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {goal.tasks?.length || 0} tasks • {goal.logs?.length || 0} tool logs
                    </p>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-6 pb-6 pt-2 border-t border-slate-800/80 space-y-5 animate-fade-in">
                    {goal.plan_summary && (
                      <p className="text-sm text-slate-300">{goal.plan_summary}</p>
                    )}

                    {/* Tasks List */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                        Tasks ({goal.tasks?.length || 0})
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {(goal.tasks || []).map((t) => (
                          <div
                            key={t.id}
                            className="rounded-xl bg-navy-950/75 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-white truncate">{t.title}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <PriorityBadge priority={t.priority} />
                                <span className="text-[11px] font-mono text-slate-400">
                                  {t.due_date}
                                </span>
                              </div>
                            </div>
                            <StatusBadge status={t.status} />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Final Report Summary */}
                    {goal.final_report && (
                      <div className="rounded-xl bg-emerald-950/20 border border-emerald-500/25 p-4 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                          <FileText className="w-4 h-4" />
                          <span>Final Report</span>
                        </div>
                        <p className="text-sm text-slate-200">
                          {goal.final_report.executive_summary}
                        </p>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <Link
                        to={`/execution/${goal.id}`}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/35 text-xs font-semibold text-violet-200 transition-colors"
                      >
                        <span>Open Full Execution Trace</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

