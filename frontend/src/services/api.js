import axios from 'axios';

export function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  return raw.endsWith('/api') ? raw : `${raw}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('taskpilot_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('taskpilot_token');
      localStorage.removeItem('taskpilot_user');
      window.dispatchEvent(new Event('taskpilot:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'Something went wrong') {
  const details = err?.response?.data?.error?.details;
  if (Array.isArray(details) && details.length > 0 && details[0]?.message) {
    return details[0].message;
  }
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export const systemService = {
  async getHealth() {
    const res = await api.get('/health');
    return res.data;
  },
};

export const authService = {
  async register({ name, email, password }) {
    const res = await api.post('/auth/register', { name, email, password });
    return res.data?.data;
  },
  async login({ email, password }) {
    const res = await api.post('/auth/login', { email, password });
    return res.data?.data;
  },
  async me() {
    const res = await api.get('/auth/me');
    return res.data?.data?.user;
  },
};

export const agentService = {
  async generatePlan({ goalText, startDate, targetDays }) {
    const res = await api.post('/agent/plan', { goalText, startDate, targetDays });
    return res.data?.data;
  },
  async approvePlan({ goalId, tasks, explicitApproval = true }) {
    const res = await api.post('/agent/approve', { goalId, tasks, explicitApproval });
    return res.data?.data;
  },
  async executePlan({ goalId, simulateRecoverableFailure = false, maxRetries = 2 }) {
    const res = await api.post('/agent/execute', {
      goalId,
      simulateRecoverableFailure,
      maxRetries,
    });
    return res.data?.data;
  },
  async replanGoal({ goalId, failedTaskId, failureReason }) {
    const res = await api.post('/agent/replan', {
      goalId,
      failedTaskId: failedTaskId || undefined,
      failureReason,
    });
    return res.data?.data;
  },
  async getLogs(goalId) {
    const res = await api.get(`/agent/logs/${goalId}`);
    return res.data?.data?.logs || [];
  },
};

export const taskService = {
  async listTasks(goalId) {
    const params = goalId ? { goalId } : undefined;
    const res = await api.get('/tasks', { params });
    return res.data?.data || { tasks: [], deadlineSummary: null };
  },
  async updateTask(taskId, updates) {
    const res = await api.patch(`/tasks/${taskId}`, updates);
    return res.data?.data?.task;
  },
};

export const historyService = {
  async getHistory(limit = 20) {
    const res = await api.get('/history', { params: { limit } });
    return res.data?.data?.goals || [];
  },
};
