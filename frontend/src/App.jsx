import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AgentProvider } from './context/AgentContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { SidebarLayout } from './components/SidebarLayout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { ExecutionPanelPage } from './pages/ExecutionPanelPage';
import { HistoryPage } from './pages/HistoryPage';

function ProtectedPage({ children }) {
  return (
    <ProtectedRoute>
      <SidebarLayout>{children}</SidebarLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AgentProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedPage>
                    <DashboardPage />
                  </ProtectedPage>
                }
              />
              <Route
                path="/workspace"
                element={
                  <ProtectedPage>
                    <WorkspacePage />
                  </ProtectedPage>
                }
              />
              <Route
                path="/execution"
                element={
                  <ProtectedPage>
                    <ExecutionPanelPage />
                  </ProtectedPage>
                }
              />
              <Route
                path="/execution/:goalId"
                element={
                  <ProtectedPage>
                    <ExecutionPanelPage />
                  </ProtectedPage>
                }
              />
              <Route
                path="/history"
                element={
                  <ProtectedPage>
                    <HistoryPage />
                  </ProtectedPage>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AgentProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

