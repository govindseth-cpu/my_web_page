# TaskPilot AI — Autonomous Task Management Agent

**Theme:** Autonomous Task Agents  
**Tagline:** Turn any natural-language goal into a human-approved, tool-executed, self-healing execution plan.

---

## 1. Project Introduction

**TaskPilot AI** is an AI-powered autonomous task management platform built with React, Node.js/Express, Supabase PostgreSQL, and the Google Gemini API. Instead of static to-do lists or ungrounded chatbot replies, TaskPilot AI converts a user's high-level goal into an editable multi-day action plan, enforces explicit human approval, executes tasks sequentially through Zod-validated tools, detects and recovers from failures via automatic replanning, and generates a grounded final report backed by real database and calendar logs.

---

## 2. Problem Statement & Proposed Solution

### Problem
Students, builders, and teams often start projects with an ambiguous goal (e.g., *"Help me prepare a college hackathon project in 3 days"*) and struggle to break it into prioritized milestones, track approaching deadlines, adapt when a step fails, and keep an audit trail of progress.

### Proposed Solution
TaskPilot AI implements a **Human-in-the-Loop Autonomous Agent** workflow:
1. **Natural-Language Planning:** Gemini AI decomposes the goal into prioritized tasks with realistic timelines.
2. **Calendar Grounding:** The Date & Calendar Calculator tool verifies schedule distribution and deadline urgency.
3. **Human Approval Gate:** Users inspect and edit any task card (title, description, priority, due date) and must explicitly approve the plan before execution begins.
4. **Tool-Driven Execution & Logging:** The orchestrator executes steps using Gemini Function Calling + two real, Zod-validated tools (`supabase_task_manager` and `date_calendar_calculator`), logging inputs, outputs, status, and execution time in milliseconds.
5. **Failure Detection & Replanning:** Recoverable failures trigger bounded retries and automatic Gemini replanning to generate replacement recovery tasks.
6. **Grounded Final Report:** Synthesizes verified execution outcomes while clearly distinguishing any simulated demo failures from real tool results.

---

## 3. Core Features

- **JWT & bcrypt Authentication:** Secure registration, login, and protected API routes.
- **SaaS Analytics Dashboard:** KPI counters (Total, Completed, Pending, Failed), animated progress chart, deadline monitor, and recent activity.
- **AI Agent Workspace:** Goal input, 1-click Hackathon Demo prompt, editable task cards, explicit approval gate, and simulated recoverable failure demo toggle.
- **Live Agent Execution Panel:** Step-by-step execution trace with thinking summaries, tool I/O inspection, execution timings, status badges, manual replanning, and Final Report card.
- **Persistent Task History:** Full archive of previous goals, plans, tool logs, and final reports stored in Supabase.

---

## 4. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, React Router v6, Tailwind CSS, Lucide Icons, Axios |
| **Backend** | Node.js, Express.js, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, Morgan |
| **Database** | Supabase PostgreSQL with Row Level Security (RLS) |
| **AI & Agent** | Google Gemini API (`@google/genai`) with structured JSON & Function Calling |
| **Deployment** | Vercel (Frontend), Render (Backend), Supabase (Database) |

---

## 5. System Architecture

```mermaid
flowchart LR
    U[User / React SaaS UI] -->|JWT Auth + REST| API[Express API Server]
    API --> AUTH[Auth & Zod Middleware]
    AUTH --> AGENT[TaskPilot Agent Orchestrator]
    AGENT <-->|Structured JSON & Function Calling| GEMINI[Google Gemini API]
    AGENT -->|Zod-Validated Calls| T1[Tool 1: Supabase Task Manager]
    AGENT -->|Zod-Validated Calls| T2[Tool 2: Date & Calendar Calculator]
    T1 <-->|Service Role Client| DB[(Supabase PostgreSQL)]
```

---

## 6. Autonomous Agent Workflow

```text
USER GOAL ("Help me prepare a college hackathon project in 3 days.")
   ↓
GEMINI AI PLANNER (Structured Task Breakdown)
   ↓
DATE & CALENDAR CALCULATOR (Schedule Verification)
   ↓
USER REVIEW, EDITS & EXPLICIT APPROVAL (POST /api/agent/approve)
   ↓
AGENT ORCHESTRATOR (POST /api/agent/execute)
   ↓
GEMINI FUNCTION CALLING -> SELECT & CALL REAL TOOLS
   ↓
EXECUTE TASKS & LOG I/O + EXECUTION TIME TO SUPABASE
   ↓
EVALUATE RESULTS -> BOUNDED RETRY -> AUTO-REPLAN ON FAILURE
   ↓
GROUNDED FINAL AI REPORT
```

---

## 7. Project Structure

```text
TaskPilot-AI/
├── frontend/
│   ├── src/
│   │   ├── components/       # ProgressChart, SidebarLayout, StatusBadge, ProtectedRoute
│   │   ├── context/          # AuthContext, AgentContext, ToastContext
│   │   ├── pages/            # Landing, Login, Register, Dashboard, Workspace, Execution, History
│   │   ├── services/         # Axios API client & error parser
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── .env.example
├── backend/
│   ├── src/
│   │   ├── agents/           # geminiPlanner.js, taskPilotAgent.js
│   │   ├── config/           # env.js, gemini.js, supabase.js
│   │   ├── controllers/      # auth, agent, task, history controllers
│   │   ├── middleware/       # authMiddleware.js, errorMiddleware.js
│   │   ├── routes/           # Express route definitions
│   │   ├── services/         # authService.js
│   │   ├── tools/            # supabaseTaskTool.js, dateCalculatorTool.js, toolRegistry.js
│   │   ├── utils/            # errors.js, asyncHandler.js, jwt.js
│   │   ├── validators/       # Zod schemas for auth, agent, and tools
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/                # Node test runner suite (core.test.js)
│   ├── package.json
│   └── .env.example
├── database/
│   └── schema.sql            # Supabase PostgreSQL schema + RLS policies
├── README.md
└── .gitignore
```

---

## 8. Database Setup (Supabase)

1. Create a new project in [Supabase](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard.
3. Copy and run the entire contents of [`database/schema.sql`](database/schema.sql).
   This creates `users`, `goals`, `tasks`, and `agent_logs` tables, indexes, `updated_at` triggers, and Row Level Security (RLS) policies.
4. Go to **Project Settings → API** and copy:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly on the backend)
   - `anon` public key → `SUPABASE_ANON_KEY`

---

## 9. Environment Variables

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and fill in:
```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_google_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

---

## 10. Installation & Local Execution

### 1. Install Dependencies
```bash
# Backend
cd TaskPilot-AI/backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Run Backend & Tests
```bash
cd TaskPilot-AI/backend
npm test        # Runs automated unit & API tests
npm run dev     # Starts Express API on http://localhost:5000
```

Verify health check:
```bash
curl http://localhost:5000/api/health
```

### 3. Run Frontend
```bash
cd TaskPilot-AI/frontend
npm run dev     # Starts Vite dev server on http://localhost:5173
```

---

## 11. Deployment Instructions

### Backend on Render
1. Push `TaskPilot-AI` to GitHub.
2. Create a new **Web Service** on [Render](https://render.com) pointing to `backend` as the Root Directory.
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Add all environment variables from `backend/.env.example` (`PORT`, `NODE_ENV=production`, `FRONTEND_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`).

### Frontend on Vercel
1. Import the repository on [Vercel](https://vercel.com) with Root Directory set to `frontend`.
2. Framework Preset: **Vite** (`npm run build`, Output Directory: `dist`).
3. Add environment variable: `VITE_API_URL=https://<your-render-backend>.onrender.com/api`.
4. Update `FRONTEND_URL` on Render to your Vercel URL.

---

## 12. Two-Member Team Responsibilities

- **Member 1 (Frontend & UX):** Landing Page, Auth screens, SaaS Dashboard + SVG Progress Chart, AI Agent Workspace with editable task cards, Live Execution Trace UI, Task History, and Axios integration.
- **Member 2 (Backend, AI & Database):** Express API + JWT/bcrypt auth, Zod validators, Google Gemini planner & function-calling orchestrator, Supabase PostgreSQL schema + RLS, Tool 1 (`supabase_task_manager`), Tool 2 (`date_calendar_calculator`), automated tests, and Render/Supabase deployment.

---

## 13. Hackathon Demo Script (3–5 Minutes)

### Minute 0:00 – 0:45 | Problem & Landing Page
- Open `/` (Landing Page).
- Introduce **TaskPilot AI**: explain that standard AI chat apps only generate static text, whereas TaskPilot AI plans, asks human approval, runs real tools, recovers from failures, and generates grounded reports.
- Sign in (or register) and land on the **Dashboard** showing KPI counters, progress chart, and deadline monitor.

### Minute 0:45 – 1:45 | Goal Planning (Gemini + Date Calculator)
- Open **AI Agent Workspace** (`/workspace`).
- Click **"Load Hackathon Demo Goal"** (`"Help me prepare a college hackathon project in 3 days."`).
- Click **Generate Plan**.
- Show the Gemini-generated tasks, priorities, and dates aligned by the real `date_calendar_calculator` tool.

### Minute 1:45 – 2:30 | Human-in-the-Loop Edit & Approval
- Edit one task's title or priority directly on its card (e.g., upgrade final pitch prep to `critical`).
- Point out that **Execute Agent** remains locked until explicit approval is granted.
- Keep **"Simulate recoverable failure & auto-replan"** checked so judges can observe self-healing.
- Click **Approve Plan**.

### Minute 2:30 – 3:45 | Autonomous Execution, Simulated Failure & Replanning
- Click **Execute Agent**.
- When redirected to **Execution Panel** (`/execution/:goalId`), walk through the step-by-step trace:
  - Inspect a real `date_calendar_calculator` and `supabase_task_manager` tool I/O card (showing Zod-validated input, output, and execution time in ms).
  - Highlight the clearly badged **`SIMULATED EVENT`** (`simulated_fault_injector`), bounded retry, and **`gemini_ai_replanner`** generating and completing a `[Recovery]` task in Supabase.
  - Show the grounded **Final AI Execution Report** summarizing completed tasks, real tool calls, and simulated failure handling.

### Minute 3:45 – 4:30 | Persistence & Wrap-Up
- Open **Task History** (`/history`) and **Dashboard** (`/dashboard`) to show that all goals, tasks, tool logs, and final reports are persisted in Supabase PostgreSQL.
- Conclude with architecture & security highlights (backend-only Gemini key, JWT + bcrypt, Zod validation, RLS).

