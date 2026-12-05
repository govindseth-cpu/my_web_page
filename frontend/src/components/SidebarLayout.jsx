import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bot,
  LayoutDashboard,
  Sparkles,
  Activity,
  History,
  LogOut,
  Menu,
  X,
  Server,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { systemService } from '../services/api';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/workspace', label: 'AI Agent Workspace', icon: Sparkles },
  { to: '/execution', label: 'Execution Panel', icon: Activity },
  { to: '/history', label: 'Task History', icon: History },
];

export function SidebarLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    systemService
      .getHealth()
      .then((data) => setHealth(data))
      .catch(() => setHealth({ status: 'unreachable' }));
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-6 py-5 border-b border-violet-500/15 flex items-center justify-between">
        <NavLink to="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl gradient-btn flex items-center justify-center shadow-lg shadow-violet-600/30">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-violet-200 to-indigo-300 bg-clip-text text-transparent">
              TaskPilot AI
            </span>
            <p className="text-[11px] text-slate-400 font-medium">Autonomous Agent</p>
          </div>
        </NavLink>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-violet-600/25 to-indigo-600/15 text-white border border-violet-500/35 shadow-sm shadow-violet-500/10'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0 text-violet-400" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 space-y-3 border-t border-violet-500/15">
        {health && (
          <div className="rounded-xl bg-navy-950/70 border border-slate-800 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-slate-300 mb-1">
              <Server className="w-3.5 h-3.5 text-violet-400" />
              <span>System Status</span>
              <span
                className={`ml-auto w-2 h-2 rounded-full ${
                  health.status === 'ok' ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
            </div>
            {health.services && (
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  Gemini:{' '}
                  <strong className={health.services.gemini ? 'text-emerald-400' : 'text-amber-400'}>
                    {health.services.gemini ? 'Ready' : 'Key needed'}
                  </strong>
                </span>
                <span>
                  DB:{' '}
                  <strong className={health.services.supabase ? 'text-emerald-400' : 'text-amber-400'}>
                    {health.services.supabase ? 'Ready' : 'Key needed'}
                  </strong>
                </span>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl bg-navy-800/60 border border-slate-700/60 px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{user?.name || 'User'}</p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#070B19]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 bg-navy-900/80 border-r border-violet-500/15 backdrop-blur-xl sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-72 bg-navy-900 border-r border-violet-500/20 h-full">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center justify-between px-4 py-3.5 border-b border-violet-500/15 bg-navy-900/80 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg gradient-btn flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-white">TaskPilot AI</span>
          </div>
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-slate-300 hover:bg-white/5"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}

