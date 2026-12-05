import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  AlertOctagon,
  ListTodo,
  Sparkles,
  ArrowRight,
  CalendarClock,
  Activity,
  Loader2,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage, historyService, taskService } from '../services/api';
import { ProgressChart } from '../components/ProgressChart';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tasks, setTasks] = useState([]);
  const [deadlineSummary, setDeadlineSummary] = useState(null);
  const [recentGoals, setRecentGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [tasksData, goalsData] = await Promise.all([
        taskService.listTasks(),
        historyService.getHistory(5),
      ]);
      setTasks(tasksData.tasks || []);
      setDeadlineSummary(tasksData.deadlineSummary || null);
      setRecentGoals(goalsData || []);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not load dashboard metrics');
      setErrorMsg(msg);
      showToast(msg, 'warning');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const pendingTasks = tasks.filter((t) =>
    ['pending', 'approved', 'running'].includes(t.status)
  ).length;
  const failedTasks = tasks.filter((t) => t.status === 'failed').length;
  const replannedTasks = tasks.filter((t) => t.status === 'replanned').length;

  const kpis = [
    {
      label: 'Total Tasks',
      value: totalTasks,
      icon: ListTodo,
      accent: 'from-violet-500/20 to-indigo-500/10 border-violet-500/30 text-violet-300',
    },
    {
      label: 'Completed Tasks',
      value: completedTasks,
      icon: CheckCircle2,
      accent: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/30 text-emerald-300',
    },
    {
      label: 'Pending / Active',
      value: pendingTasks,
      icon: Clock,
      accent: 'from-sky-500/20 to-blue-500/10 border-sky-500/30 text-sky-300',
    },
    {
      label: 'Failed Tasks',
      value: failedTasks,
      icon: AlertOctagon,
      accent: 'from-rose-500/20 to-pink-500/10 border-rose-500/30 text-rose-300',
    },
  ];

  const handleToggleComplete = async (task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      const updated = await taskService.updateTask(task.id, { status: nextStatus });
      if (updated) {
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        showToast(`Task marked ${nextStatus}`, 'success');
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to update task'), 'error');
    }
  };

  return (
    <div className="space-y-8">
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 flex items-center justify-between gap-3 text-sm text-rose-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={loadDashboard}
            className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}
      {/* Welcome Banner */}
      <div className="glass-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-400">
            Autonomous Command Center
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Welcome back, {user?.name || 'Pilot'}
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Monitor autonomous agent runs, track deadline health via Date Calculator, and launch new
            AI-orchestrated goals.
          </p>
        </div>

        <Link
          to="/workspace"
          className="gradient-btn shrink-0 px-5 py-3 rounded-xl text-sm font-semibold text-white shadow-lg shadow-violet-600/25 flex items-center gap-2 transition-all"
        >
          <Sparkles className="w-4 h-4" />
          <span>New AI Goal</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map(({ label, value, icon: Icon, accent }) => (
          <div
            key={label}
            className="glass-card rounded-2xl p-5 flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {label}
              </p>
              <p className="text-3xl font-extrabold text-white mt-1.5">
                {loading ? '—' : value}
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-xl bg-gradient-to-br border flex items-center justify-center ${accent}`}
            >
              <Icon className="w-6 h-6" />
            </div>
          </div>
        ))}
      </div>

      {/* Chart + Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-white">Task Execution Progress</h2>
              <p className="text-xs text-slate-400">Live distribution across Supabase tasks</p>
            </div>
            <Activity className="w-5 h-5 text-violet-400" />
          </div>

          {loading ? (
            <div className="h-44 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
            </div>
          ) : (
            <ProgressChart
              completed={completedTasks}
              pending={pendingTasks}
              failed={failedTasks}
              replanned={replannedTasks}
            />
          )}
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-white">Deadline Monitor</h2>
              <p className="text-xs text-slate-400">Powered by Date & Calendar Calculator</p>
            </div>
            <CalendarClock className="w-5 h-5 text-violet-400" />
          </div>

          {loading ? (
            <div className="flex-1 flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
            </div>
          ) : deadlineSummary?.evaluations?.length ? (
            <div className="space-y-3 overflow-y-auto max-h-64 pr-1">
              {deadlineSummary.evaluations.slice(0, 5).map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="rounded-xl bg-navy-950/75 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{item.title}</p>
                    <p className="text-xs text-slate-400">Due: {item.due_date}</p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                      item.urgency === 'overdue'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                        : item.urgency === 'due_today' || item.urgency === 'approaching'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    }`}
                  >
                    {item.days_remaining < 0
                      ? `${Math.abs(item.days_remaining)}d overdue`
                      : item.days_remaining === 0
                      ? 'Due today'
                      : `${item.days_remaining}d left`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-400 text-sm">
              <p>No scheduled tasks yet.</p>
              <Link to="/workspace" className="text-violet-400 hover:underline mt-1 text-xs">
                Create a goal in AI Agent Workspace →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity & Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white">Recent Goals</h2>
            <Link to="/history" className="text-xs font-semibold text-violet-400 hover:underline">
              View All →
            </Link>
          </div>
          {recentGoals.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              No goals recorded yet. Start by generating a plan!
            </p>
          ) : (
            <div className="space-y-3">
              {recentGoals.map((g) => (
                <Link
                  key={g.id}
                  to={`/execution/${g.id}`}
                  className="block rounded-xl bg-navy-950/75 border border-slate-800 hover:border-violet-500/40 p-3.5 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-100 line-clamp-1">
                      {g.goal_text}
                    </p>
                    <StatusBadge status={g.status} />
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {g.tasks?.length || 0} tasks • {g.logs?.length || 0} tool logs
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white">Recent Tasks</h2>
            <span className="text-xs text-slate-400">Click status to toggle</span>
          </div>
          {tasks.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              Your tasks will appear here once an AI plan is generated.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {tasks.slice(0, 8).map((task) => (
                <div
                  key={task.id}
                  className="rounded-xl bg-navy-950/75 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{task.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <PriorityBadge priority={task.priority} />
                      <span className="text-[11px] text-slate-400 font-mono">{task.due_date}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleComplete(task)}
                    className="shrink-0 hover:scale-105 transition-transform"
                    title="Toggle completed"
                  >
                    <StatusBadge status={task.status} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

