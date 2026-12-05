-- ============================================================================
-- TaskPilot AI - Complete Supabase PostgreSQL Schema
-- Execute this script in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- Enable UUID generation helper
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. USERS TABLE
-- Matches queries in: backend/src/services/authService.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL DEFAULT 'TaskPilot User'
        CHECK (char_length(trim(name)) >= 1),
    email TEXT UNIQUE NOT NULL
        CHECK (position('@' IN email) > 1),
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. GOALS TABLE
-- Matches queries in: taskPilotAgent.js, agentController.js, supabaseTaskTool.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    goal_text TEXT NOT NULL
        CHECK (char_length(trim(goal_text)) >= 1),
    status TEXT NOT NULL DEFAULT 'planned'
        CHECK (status IN ('planned', 'approved', 'executing', 'completed', 'failed', 'replanned')),
    plan_summary TEXT,
    target_days INTEGER
        CHECK (target_days IS NULL OR target_days >= 1),
    final_report JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. TASKS TABLE
-- Matches queries in: taskPilotAgent.js, taskController.js, supabaseTaskTool.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL
        CHECK (char_length(trim(title)) >= 1),
    description TEXT NOT NULL DEFAULT '',
    priority TEXT NOT NULL DEFAULT 'medium'
        CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    due_date DATE,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'running', 'completed', 'failed', 'replanned')),
    step_order INTEGER NOT NULL DEFAULT 1
        CHECK (step_order >= 1),
    tool_hint TEXT NOT NULL DEFAULT 'supabase_task_manager'
        CHECK (tool_hint IN ('supabase_task_manager', 'date_calendar_calculator')),
    retry_count INTEGER NOT NULL DEFAULT 0
        CHECK (retry_count >= 0),
    result_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. AGENT LOGS TABLE
-- Matches queries in: taskPilotAgent.js, agentController.js, historyController.js, supabaseTaskTool.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agent_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
    task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
    step_phase TEXT NOT NULL DEFAULT 'execution',
    thinking_summary TEXT,
    tool_name TEXT NOT NULL,
    input JSONB NOT NULL DEFAULT '{}'::jsonb,
    output JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL
        CHECK (status IN ('running', 'success', 'failed', 'retrying', 'replanned', 'simulated_failure')),
    execution_time INTEGER NOT NULL DEFAULT 0
        CHECK (execution_time >= 0),
    is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEXES FOR BACKEND QUERY PATTERNS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_goals_user_created
    ON public.goals(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tasks_goal_step
    ON public.tasks(goal_id, step_order ASC);

CREATE INDEX IF NOT EXISTS idx_tasks_user_step_created
    ON public.tasks(user_id, step_order ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_logs_goal_created
    ON public.agent_logs(goal_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_agent_logs_task_id
    ON public.agent_logs(task_id)
    WHERE task_id IS NOT NULL;

-- ============================================================================
-- AUTOMATIC updated_at TRIGGER
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_goals_updated_at ON public.goals;
CREATE TRIGGER trg_goals_updated_at
    BEFORE UPDATE ON public.goals
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON public.tasks;
CREATE TRIGGER trg_tasks_updated_at
    BEFORE UPDATE ON public.tasks
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- CROSS-TABLE INTEGRITY TRIGGERS
-- 1. Prevent tasks from referencing another user's goal
-- 2. Prevent agent_logs from referencing a task belonging to a different goal
-- ============================================================================
CREATE OR REPLACE FUNCTION public.enforce_task_goal_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    goal_owner UUID;
BEGIN
    SELECT user_id INTO goal_owner
    FROM public.goals
    WHERE id = NEW.goal_id;

    IF goal_owner IS NULL THEN
        RAISE EXCEPTION 'Referenced goal (%) does not exist', NEW.goal_id;
    END IF;

    IF goal_owner <> NEW.user_id THEN
        RAISE EXCEPTION 'Task user_id (%) does not match goal owner (%)', NEW.user_id, goal_owner;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tasks_goal_ownership ON public.tasks;
CREATE TRIGGER trg_tasks_goal_ownership
    BEFORE INSERT OR UPDATE OF goal_id, user_id ON public.tasks
    FOR EACH ROW EXECUTE FUNCTION public.enforce_task_goal_ownership();

CREATE OR REPLACE FUNCTION public.enforce_agent_log_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    task_goal UUID;
BEGIN
    IF NEW.task_id IS NOT NULL THEN
        SELECT goal_id INTO task_goal
        FROM public.tasks
        WHERE id = NEW.task_id;

        IF task_goal IS NULL THEN
            RAISE EXCEPTION 'Referenced task (%) does not exist', NEW.task_id;
        END IF;

        IF task_goal <> NEW.goal_id THEN
            RAISE EXCEPTION 'agent_logs.task_id (%) belongs to goal (%), not goal (%)', NEW.task_id, task_goal, NEW.goal_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_agent_logs_integrity ON public.agent_logs;
CREATE TRIGGER trg_agent_logs_integrity
    BEFORE INSERT OR UPDATE OF goal_id, task_id ON public.agent_logs
    FOR EACH ROW EXECUTE FUNCTION public.enforce_agent_log_integrity();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) & DATA ACCESS CONTROL
-- Note: Your Node.js backend uses SUPABASE_SERVICE_ROLE_KEY (server-side only),
-- which bypasses RLS while enforcing user_id ownership via JWT middleware.
-- Enabling RLS with no anon policies blocks unauthorized public anon access.
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.users, public.goals, public.tasks, public.agent_logs FROM anon;

DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
CREATE POLICY "Users can view own profile"
    ON public.users FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users manage own goals" ON public.goals;
CREATE POLICY "Users manage own goals"
    ON public.goals FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own tasks" ON public.tasks;
CREATE POLICY "Users manage own tasks"
    ON public.tasks FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own agent logs" ON public.agent_logs;
CREATE POLICY "Users manage own agent logs"
    ON public.agent_logs FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.goals
            WHERE goals.id = agent_logs.goal_id
              AND goals.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.goals
            WHERE goals.id = agent_logs.goal_id
              AND goals.user_id = auth.uid()
        )
    );
