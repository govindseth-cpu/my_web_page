import { Link } from 'react-router-dom';
import {
  Bot,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Wrench,
  RefreshCw,
  FileText,
  CalendarClock,
  Database,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Gemini AI Goal Planner',
    description:
      'Turns natural-language goals into structured, prioritized, multi-day action plans with accurate timelines.',
  },
  {
    icon: ShieldCheck,
    title: 'Human-in-the-Loop Approval',
    description:
      'Edit titles, priorities, and deadlines on every task card and explicitly approve before any execution runs.',
  },
  {
    icon: Wrench,
    title: 'Real Zod-Validated Tools',
    description:
      'Executes real Supabase PostgreSQL operations and Date & Calendar calculations with full input/output logging.',
  },
  {
    icon: RefreshCw,
    title: 'Error Detection & Auto-Replan',
    description:
      'Detects recoverable failures, performs bounded retries, and invokes Gemini to generate recovery steps automatically.',
  },
  {
    icon: CalendarClock,
    title: 'Smart Deadline Intelligence',
    description:
      'Computes exact day offsets, approaching deadline warnings, and priority-weighted schedules.',
  },
  {
    icon: FileText,
    title: 'Grounded Final Reports',
    description:
      'Produces executive summaries backed strictly by verified tool results and execution logs.',
  },
];

const PIPELINE_STEPS = [
  'User Goal',
  'Gemini Planner',
  'Structured Plan',
  'User Approval',
  'Agent Orchestrator',
  'Real Tools',
  'Evaluate & Replan',
  'Final Report',
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <header className="border-b border-violet-500/15 bg-navy-950/75 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl gradient-btn flex items-center justify-center shadow-lg shadow-violet-600/30">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-extrabold bg-gradient-to-r from-white via-violet-200 to-indigo-300 bg-clip-text text-transparent">
              TaskPilot AI
            </span>
          </Link>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="gradient-btn px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-lg shadow-violet-600/25 flex items-center gap-2 transition-all"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="gradient-btn px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-lg shadow-violet-600/25 flex items-center gap-2 transition-all"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Autonomous Task Agents • Powered by Google Gemini & Supabase</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.1]">
              Turn Any Goal Into an{' '}
              <span className="bg-gradient-to-r from-violet-400 via-fuchsia-300 to-indigo-400 bg-clip-text text-transparent">
                Autonomous Execution Plan
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
              TaskPilot AI understands your natural-language goal, drafts an editable multi-day
              roadmap, waits for your explicit approval, executes real tools with live telemetry,
              automatically replans on failure, and delivers a grounded final report.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Link
                to={isAuthenticated ? '/workspace' : '/register'}
                className="gradient-btn w-full sm:w-auto px-7 py-3.5 rounded-xl text-base font-semibold text-white shadow-xl shadow-violet-600/30 flex items-center justify-center gap-2 transition-all"
              >
                <span>{isAuthenticated ? 'Launch AI Workspace' : 'Get Started Free'}</span>
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                to="/login"
                className="w-full sm:w-auto px-7 py-3.5 rounded-xl text-base font-semibold text-slate-200 border border-slate-700 hover:border-violet-500/50 hover:bg-white/5 transition-all"
              >
                Sign In to Workspace
              </Link>
            </div>
          </div>

          {/* Pipeline Strip */}
          <div className="mt-16 glass-card rounded-2xl p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Verified Agent Execution Pipeline
              </span>
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-emerald-400" />
                Every tool call logged & Zod-validated
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
              {PIPELINE_STEPS.map((step, i) => (
                <div
                  key={step}
                  className="rounded-xl bg-navy-950/80 border border-violet-500/20 px-3 py-3 flex flex-col justify-between gap-2"
                >
                  <span className="text-[11px] font-mono text-violet-400">0{i + 1}</span>
                  <span className="text-xs font-semibold text-slate-100 leading-tight">{step}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-16 border-t border-violet-500/10 bg-navy-950/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Built for Real Autonomous Execution
            </h2>
            <p className="text-slate-400 mt-2 text-sm sm:text-base">
              No fake AI fluff — structured planning, real tool invocation, and transparent audit trails.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="glass-card rounded-2xl p-6 hover:border-violet-400/40 transition-all group"
              >
                <div className="w-11 h-11 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300 mb-4 group-hover:scale-105 transition-transform">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Banner */}
      <section className="py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="glass-card rounded-2xl p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Ready for Hackathon Demo</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white">
                Try: &ldquo;Help me prepare a college hackathon project in 3 days.&rdquo;
              </h3>
              <p className="text-sm text-slate-400">
                Watch Gemini plan 3 days of tasks, validate dates, handle a simulated recoverable
                failure, replan, and generate your final report.
              </p>
            </div>
            <Link
              to={isAuthenticated ? '/workspace' : '/register'}
              className="gradient-btn shrink-0 px-6 py-3 rounded-xl text-sm font-semibold text-white shadow-lg shadow-violet-600/25 flex items-center gap-2"
            >
              <span>Try It Now</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-violet-500/10 py-6 text-center text-xs text-slate-500">
        TaskPilot AI • Autonomous Task Agent Platform • React, Express, Supabase & Google Gemini
      </footer>
    </div>
  );
}

