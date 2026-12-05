import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  Brain,
  Wrench,
  Clock,
  RefreshCw,
  FileCheck2,
  AlertTriangle,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import { agentService, getApiErrorMessage, historyService } from '../services/api';
import { useAgent } from '../context/AgentContext';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';

function LogItem({ log }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 transition-all ${
        log.is_simulated
          ? 'bg-orange-950/20 border-orange-500/40'
          : log.status === 'replanned'
          ? 'bg-fuchsia-950/20 border-fuchsia-500/35'
          : 'bg-navy-950/80 border-slate-800'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-2.5 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/30 text-[11px] font-mono uppercase text-violet-300">
            {log.step_phase || 'execution'}
          </span>
          <span className="text-sm font-bold text-white flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 text-violet-400" />
            {log.tool_name}
          </span>
          <StatusBadge status={log.status} />
          {log.is_simulated && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-500/20 border border-orange-500/40 text-[11px] font-semibold text-orange-300">
              <AlertTriangle className="w-3 h-3" />
              SIMULATED EVENT (Not a real tool error)
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {log.execution_time} ms
          </span>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="text-violet-400 hover:text-violet-300 flex items-center gap-1 font-sans font-semibold"
          >
            <span>{expanded ? 'Hide I/O' : 'Inspect I/O'}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {log.thinking_summary && (
        <div className="mt-3 flex items-start gap-2.5 text-sm text-slate-300">
          <Brain className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
          <p>{log.thinking_summary}</p>
        </div>
      )}

      {expanded && (
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-3 animate-fade-in">
          <div className="rounded-xl bg-black/40 border border-slate-800 p-3 overflow-x-auto">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Tool Input (Zod Validated)
            </p>
            <pre className="text-xs font-mono text-sky-200 whitespace-pre-wrap">
              {JSON.stringify(log.input, null, 2)}
            </pre>
          </div>
          <div className="rounded-xl bg-black/40 border border-slate-800 p-3 overflow-x-auto">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Tool Output
            </p>
            <pre className="text-xs font-mono text-emerald-200 whitespace-pre-wrap">
              {JSON.stringify(log.output, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

export function ExecutionPanelPage() {
  const { goalId } = useParams();
  const { showToast } = useToast();
  const {
    activeGoal,
    planTasks,
    executionLogs,
    finalReport,
    loadGoalState,
  } = useAgent();

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [replanning, setReplanning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [replanReason, setReplanReason] = useState('Schedule bottleneck detected; need lighter milestone split.');

  const fetchGoalExecution = useCallback(async (targetId) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [goals, logs] = await Promise.all([
        historyService.getHistory(20),
        targetId ? agentService.getLogs(targetId) : Promise.resolve(null),
      ]);

      const matched = targetId
        ? goals.find((g) => g.id === targetId)
        : goals[0];

      if (matched) {
        const resolvedLogs = logs || matched.logs || [];
        loadGoalState({
          goal: matched,
          tasks: matched.tasks || [],
          logs: resolvedLogs,
          final_report: matched.final_report || null,
        });
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load execution trace');
      setErrorMsg(msg);
      showToast(msg, 'warning');
    } finally {
      setLoading(false);
    }
  }, [loadGoalState, showToast]);

  useEffect(() => {
    if (goalId) {
      if (activeGoal?.id !== goalId || executionLogs.length === 0) {
        fetchGoalExecution(goalId);
      }
    } else if (!activeGoal) {
      fetchGoalExecution(null);
    }
  }, [goalId, activeGoal, executionLogs.length, fetchGoalExecution]);

  useEffect(() => {
    if (planTasks.length > 0 && !planTasks.some((t) => t.id === selectedTaskId)) {
      const fallback = planTasks.find((t) => t.status === 'failed') || planTasks[0];
      setSelectedTaskId(fallback?.id || '');
    }
  }, [planTasks, selectedTaskId]);

  const handleManualReplan = async () => {
    if (!activeGoal?.id) return;
    setReplanning(true);
    setErrorMsg('');
    try {
      const targetTaskId = selectedTaskId || planTasks[0]?.id;
      await agentService.replanGoal({
        goalId: activeGoal.id,
        failedTaskId: targetTaskId,
        failureReason: replanReason,
      });
      showToast('Gemini AI generated recovery tasks!', 'success');
      await fetchGoalExecution(activeGoal.id);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Replan failed');
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setReplanning(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
        <p className="text-sm text-slate-400">Loading live execution trace...</p>
      </div>
    );
  }

  if (!activeGoal) {
    return (
      <div className="glass-card rounded-2xl p-10 text-center space-y-4">
        <Activity className="w-10 h-10 text-violet-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">No Active Execution Trace</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Generate and execute an AI plan in the Agent Workspace to inspect live tool calls,
          thinking summaries, and replanning logs here.
        </p>
        <Link
          to="/workspace"
          className="inline-flex items-center gap-2 gradient-btn px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
        >
          <Sparkles className="w-4 h-4" />
          <span>Go to AI Agent Workspace</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 flex items-center gap-2.5 text-sm text-rose-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="glass-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-violet-400">
              Agent Execution Panel
            </span>
            <StatusBadge status={activeGoal.status} />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">
            {activeGoal.goal_text}
          </h1>
          <p className="text-xs text-slate-400 font-mono">
            Goal ID: {activeGoal.id} • {executionLogs.length} logged trace events
          </p>
        </div>

        <button
          onClick={() => fetchGoalExecution(activeGoal.id)}
          className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-white/5 text-xs font-semibold text-slate-200 flex items-center gap-2 self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Trace</span>
        </button>
      </div>

      {/* Tasks Status Strip */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Task Status Board</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {planTasks.map((t, i) => (
            <div
              key={t.id || i}
              className="rounded-xl bg-navy-950/75 border border-slate-800 p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-white">
                  {i + 1}. {t.title}
                </p>
                <StatusBadge status={t.status} />
              </div>
              {t.result_summary && (
                <p className="text-xs text-slate-300">{t.result_summary}</p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <PriorityBadge priority={t.priority} />
                <span className="text-[11px] font-mono text-slate-400">Due: {t.due_date}</span>
                {t.retry_count > 0 && (
                  <span className="text-[11px] text-amber-300 font-mono">
                    Retries: {t.retry_count}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Final Report Card */}
      {finalReport && (
        <div className="glass-card rounded-2xl p-6 space-y-5 border-emerald-500/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileCheck2 className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg font-bold text-white">Final AI Execution Report</h2>
            </div>
            {finalReport.metrics && (
              <div className="flex flex-wrap gap-2 text-xs font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300">
                  Completed: {finalReport.metrics.completed}/{finalReport.metrics.total_tasks}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300">
                  Real Tool Calls: {finalReport.metrics.real_tool_calls}
                </span>
                {finalReport.metrics.simulated_failures > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-orange-500/15 text-orange-300">
                    Simulated Failures: {finalReport.metrics.simulated_failures}
                  </span>
                )}
              </div>
            )}
          </div>

          <p className="text-sm text-slate-200 leading-relaxed">{finalReport.executive_summary}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-navy-950/75 border border-slate-800 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300 mb-2">
                Accomplishments
              </h3>
              <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                {(finalReport.accomplishments || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-navy-950/75 border border-slate-800 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2">
                Failures &amp; Recoveries
              </h3>
              <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                {(finalReport.failures_and_recoveries || ['No failures encountered.']).map(
                  (item, idx) => (
                    <li key={idx}>{item}</li>
                  )
                )}
              </ul>
            </div>
          </div>

          <div className="rounded-xl bg-navy-950/75 border border-slate-800 p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-1">
              Deadline Assessment
            </p>
            <p className="text-slate-300">{finalReport.deadline_assessment}</p>
          </div>

          {Array.isArray(finalReport.next_recommendations) &&
            finalReport.next_recommendations.length > 0 && (
              <div className="rounded-xl bg-navy-950/75 border border-slate-800 p-4 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-300 mb-2">
                  Next Recommendations
                </p>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  {finalReport.next_recommendations.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
        </div>
      )}

      {/* Manual Replan Trigger */}
      <div className="glass-card rounded-2xl p-5 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        {planTasks.length > 0 && (
          <select
            value={selectedTaskId}
            onChange={(e) => setSelectedTaskId(e.target.value)}
            className="bg-navy-950/85 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none lg:w-64"
          >
            {planTasks.map((t, idx) => (
              <option key={t.id} value={t.id}>
                Step {idx + 1}: {t.title}
              </option>
            ))}
          </select>
        )}
        <input
          type="text"
          value={replanReason}
          onChange={(e) => setReplanReason(e.target.value)}
          placeholder="Reason for replanning..."
          className="flex-1 bg-navy-950/85 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
        />
        <button
          onClick={handleManualReplan}
          disabled={replanning}
          className="px-4 py-2.5 rounded-xl bg-fuchsia-600/25 hover:bg-fuchsia-600/35 border border-fuchsia-500/40 text-fuchsia-200 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {replanning ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          <span>Trigger Gemini Replan</span>
        </button>
      </div>

      {/* Live Execution Trace */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-white">Step-by-Step Tool Execution Trace</h2>
        {executionLogs.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            No tool execution logs recorded for this goal yet.
          </div>
        ) : (
          <div className="space-y-3">
            {executionLogs.map((log) => (
              <LogItem key={log.id} log={log} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

