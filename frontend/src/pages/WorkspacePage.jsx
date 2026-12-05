import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  Play,
  Plus,
  Trash2,
  Calendar,
  Brain,
  ShieldAlert,
  Loader2,
  ArrowRight,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { agentService, getApiErrorMessage } from '../services/api';
import { useAgent } from '../context/AgentContext';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';

const DEMO_GOAL = 'Help me prepare a college hackathon project in 3 days.';

export function WorkspacePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const {
    activeGoal,
    planTasks,
    setPlanTasks,
    thinkingSummary,
    executionLogs,
    loadGoalState,
    resetWorkspace,
  } = useAgent();

  const [goalText, setGoalText] = useState(activeGoal?.goal_text || '');
  const [targetDays, setTargetDays] = useState(3);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [simulateFailure, setSimulateFailure] = useState(true);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState(null);

  const [generating, setGenerating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [executing, setExecuting] = useState(false);

  const isApproved = activeGoal?.status === 'approved' && !hasUnsavedEdits;
  const isCompleted = activeGoal?.status === 'completed';

  const handleGeneratePlan = async (e) => {
    e.preventDefault();
    if (goalText.trim().length < 5) {
      const msg = 'Please enter a goal of at least 5 characters.';
      setStatusFeedback({ type: 'error', message: msg });
      showToast(msg, 'warning');
      return;
    }

    setGenerating(true);
    setStatusFeedback(null);
    try {
      const data = await agentService.generatePlan({
        goalText: goalText.trim(),
        startDate,
        targetDays: Number(targetDays) || undefined,
      });
      loadGoalState({
        goal: data.goal,
        tasks: data.tasks || [],
        logs: data.logs || [],
        thinking_summary: data.thinking_summary || '',
        final_report: null,
      });
      setHasUnsavedEdits(false);
      const okMsg = 'Gemini AI generated your structured plan! Review & approve it below.';
      setStatusFeedback({ type: 'success', message: okMsg });
      showToast(okMsg, 'success');
    } catch (err) {
      const errMsg = getApiErrorMessage(err, 'Failed to generate AI plan');
      setStatusFeedback({ type: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleTaskFieldChange = (index, field, value) => {
    setHasUnsavedEdits(true);
    setPlanTasks((prev) =>
      prev.map((task, idx) => (idx === index ? { ...task, [field]: value } : task))
    );
  };

  const handleAddTask = () => {
    setHasUnsavedEdits(true);
    setPlanTasks((prev) => [
      ...prev,
      {
        title: 'New Custom Task',
        description: 'Added manually during plan review',
        priority: 'medium',
        due_date: startDate,
        step_order: prev.length + 1,
        tool_hint: 'supabase_task_manager',
        status: 'pending',
      },
    ]);
  };

  const handleRemoveTask = (index) => {
    if (planTasks.length <= 1) {
      showToast('At least one task is required in the plan.', 'warning');
      return;
    }
    setHasUnsavedEdits(true);
    setPlanTasks((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((t, i) => ({ ...t, step_order: i + 1 }))
    );
  };

  const handleApprovePlan = async () => {
    if (!activeGoal?.id) return;
    setApproving(true);
    setStatusFeedback(null);
    try {
      const payloadTasks = planTasks.map((t, idx) => ({
        id: t.id,
        title: t.title,
        description: t.description || '',
        priority: t.priority || 'medium',
        due_date: String(t.due_date).slice(0, 10),
        step_order: idx + 1,
        tool_hint: t.tool_hint || 'supabase_task_manager',
      }));

      const data = await agentService.approvePlan({
        goalId: activeGoal.id,
        tasks: payloadTasks,
        explicitApproval: true,
      });

      loadGoalState({
        goal: data.goal,
        tasks: data.tasks || [],
        logs: executionLogs,
        thinking_summary: thinkingSummary,
      });
      setHasUnsavedEdits(false);
      const okMsg = 'Plan explicitly approved! You can now execute the autonomous agent.';
      setStatusFeedback({ type: 'success', message: okMsg });
      showToast(okMsg, 'success');
    } catch (err) {
      const errMsg = getApiErrorMessage(err, 'Failed to approve plan');
      setStatusFeedback({ type: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setApproving(false);
    }
  };

  const handleExecuteAgent = async () => {
    if (!activeGoal?.id) return;
    setExecuting(true);
    setStatusFeedback(null);
    try {
      const data = await agentService.executePlan({
        goalId: activeGoal.id,
        simulateRecoverableFailure: simulateFailure,
        maxRetries: 2,
      });
      loadGoalState({
        goal: data.goal,
        tasks: data.tasks || [],
        logs: data.logs || [],
        final_report: data.final_report || null,
      });
      showToast('Autonomous agent run completed! Opening Execution Panel.', 'success');
      navigate(`/execution/${data.goal.id}`);
    } catch (err) {
      const errMsg = getApiErrorMessage(err, 'Agent execution encountered an error');
      setStatusFeedback({ type: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">AI Agent Workspace</h1>
          <p className="text-sm text-slate-400 mt-1">
            Enter a goal → Generate plan with Gemini → Edit & approve → Run autonomous agent.
          </p>
        </div>

        {activeGoal && (
          <button
            onClick={() => {
              resetWorkspace();
              setGoalText('');
              setHasUnsavedEdits(false);
              setStatusFeedback(null);
            }}
            className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white hover:bg-white/5 text-xs font-semibold flex items-center gap-2 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Start New Goal</span>
          </button>
        )}
      </div>

      {statusFeedback && (
        <div
          className={`rounded-xl border px-4 py-3 flex items-center gap-2.5 text-sm ${
            statusFeedback.type === 'error'
              ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
          }`}
        >
          {statusFeedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          )}
          <span>{statusFeedback.message}</span>
        </div>
      )}

      {/* Step 1: Goal Input */}
      <form onSubmit={handleGeneratePlan} className="glass-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <span>1. Describe Your Goal in Natural Language</span>
          </label>
          <button
            type="button"
            onClick={() => {
              setGoalText(DEMO_GOAL);
              setTargetDays(3);
            }}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 hover:bg-violet-500/25 transition-colors"
          >
            Load Hackathon Demo Goal
          </button>
        </div>

        <textarea
          rows={3}
          value={goalText}
          onChange={(e) => setGoalText(e.target.value)}
          placeholder='e.g. "Help me prepare a college hackathon project in 3 days."'
          className="w-full bg-navy-950/85 border border-slate-700/80 focus:border-violet-500 rounded-xl p-4 text-sm sm:text-base text-white placeholder-slate-500 outline-none transition-colors resize-none"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Start Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-navy-950/85 border border-slate-700/80 focus:border-violet-500 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Target Duration (Days)
            </label>
            <input
              type="number"
              min={1}
              max={365}
              value={targetDays}
              onChange={(e) => setTargetDays(e.target.value)}
              className="w-full bg-navy-950/85 border border-slate-700/80 focus:border-violet-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="gradient-btn py-2.5 px-5 rounded-xl text-sm font-semibold text-white shadow-lg shadow-violet-600/25 flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Gemini Planning...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Plan</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Step 2: Editable Plan & Approval */}
      {activeGoal && (
        <div className="glass-card rounded-2xl p-6 space-y-6 animate-slide-up">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold text-white">2. AI-Generated Task Plan</h2>
                <StatusBadge status={activeGoal.status} />
              </div>
              {activeGoal.plan_summary && (
                <p className="text-sm text-slate-300">{activeGoal.plan_summary}</p>
              )}
            </div>

            <button
              type="button"
              onClick={handleAddTask}
              disabled={isCompleted || executing}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 self-start disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
            </button>
          </div>

          {thinkingSummary && (
            <div className="rounded-xl bg-violet-950/35 border border-violet-500/25 p-4 flex items-start gap-3">
              <Brain className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                  Gemini Planner Reasoning
                </p>
                <p className="text-sm text-slate-200 mt-1">{thinkingSummary}</p>
              </div>
            </div>
          )}

          {/* Editable Task Cards */}
          <div className="space-y-4">
            {planTasks.map((task, idx) => (
              <div
                key={task.id || idx}
                className="rounded-xl bg-navy-950/80 border border-slate-800 hover:border-violet-500/30 p-4 space-y-3 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-violet-500/20 text-violet-300 text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveTask(idx)}
                    disabled={isCompleted || executing}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40"
                    title="Remove task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Task Title
                    </label>
                    <input
                      type="text"
                      value={task.title}
                      disabled={isCompleted || executing}
                      onChange={(e) => handleTaskFieldChange(idx, 'title', e.target.value)}
                      className="w-full bg-navy-900 border border-slate-700/80 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white outline-none disabled:opacity-60"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Priority
                    </label>
                    <select
                      value={task.priority}
                      disabled={isCompleted || executing}
                      onChange={(e) => handleTaskFieldChange(idx, 'priority', e.target.value)}
                      className="w-full bg-navy-900 border border-slate-700/80 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white outline-none disabled:opacity-60"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={String(task.due_date || startDate).slice(0, 10)}
                      disabled={isCompleted || executing}
                      onChange={(e) => handleTaskFieldChange(idx, 'due_date', e.target.value)}
                      className="w-full bg-navy-900 border border-slate-700/80 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white outline-none disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={task.description || ''}
                    disabled={isCompleted || executing}
                    onChange={(e) => handleTaskFieldChange(idx, 'description', e.target.value)}
                    className="w-full bg-navy-900 border border-slate-700/80 focus:border-violet-500 rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-200 outline-none disabled:opacity-60"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Step 3: Approval & Execution Controls */}
          <div className="pt-4 border-t border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <label className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => setSimulateFailure(e.target.checked)}
                className="w-4 h-4 rounded accent-violet-500"
              />
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-orange-400" />
                <span>
                  Simulate recoverable failure &amp; auto-replan (clearly tagged for demo)
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleApprovePlan}
                disabled={approving || executing || isCompleted}
                className="px-5 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-sm font-semibold flex items-center gap-2 disabled:opacity-50 transition-all"
              >
                {approving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>{isApproved ? 'Re-Approve Edited Plan' : 'Approve Plan'}</span>
              </button>

              <button
                type="button"
                onClick={handleExecuteAgent}
                disabled={!isApproved || executing}
                className="gradient-btn px-6 py-2.5 rounded-xl text-sm font-semibold text-white shadow-lg shadow-violet-600/25 flex items-center gap-2 disabled:opacity-45 transition-all"
              >
                {executing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Agent Executing...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Execute Agent</span>
                  </>
                )}
              </button>

              {isCompleted && (
                <button
                  type="button"
                  onClick={() => navigate(`/execution/${activeGoal.id}`)}
                  className="px-5 py-2.5 rounded-xl bg-violet-500/20 border border-violet-500/40 text-violet-200 text-sm font-semibold flex items-center gap-2"
                >
                  <span>View Execution Trace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

