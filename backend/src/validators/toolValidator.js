import { z } from 'zod';

// ============================================================================
// TOOL 1: Supabase Task Manager Zod Schemas
// ============================================================================
export const supabaseToolInputSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create_task'),
    goal_id: z.string().uuid(),
    user_id: z.string().uuid(),
    title: z.string().min(1).max(200),
    description: z.string().max(1500).default(''),
    priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
    due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(['pending', 'approved', 'running', 'completed', 'failed', 'replanned']).default('pending'),
    step_order: z.number().int().min(1).default(1),
  }),
  z.object({
    action: z.literal('read_tasks'),
    user_id: z.string().uuid(),
    goal_id: z.string().uuid().optional(),
  }),
  z.object({
    action: z.literal('update_task_status'),
    task_id: z.string().uuid(),
    user_id: z.string().uuid(),
    status: z.enum(['pending', 'approved', 'running', 'completed', 'failed', 'replanned']),
    result_summary: z.string().max(2000).optional(),
    retry_count: z.number().int().min(0).optional(),
  }),
  z.object({
    action: z.literal('save_execution_history'),
    goal_id: z.string().uuid(),
    task_id: z.string().uuid().nullable().optional(),
    step_phase: z.string().default('execution'),
    thinking_summary: z.string().optional(),
    tool_name: z.string(),
    input: z.record(z.any()).default({}),
    output: z.record(z.any()).default({}),
    status: z.enum(['running', 'success', 'failed', 'retrying', 'replanned', 'simulated_failure']),
    execution_time: z.number().int().min(0).default(0),
    is_simulated: z.boolean().default(false),
  }),
  z.object({
    action: z.literal('retrieve_previous_goals'),
    user_id: z.string().uuid(),
    limit: z.number().int().min(1).max(50).default(20),
  }),
]);

export const supabaseToolOutputSchema = z.object({
  ok: z.boolean(),
  action: z.string(),
  data: z.any().optional(),
  count: z.number().int().nonnegative().optional(),
  message: z.string(),
});

// ============================================================================
// TOOL 2: Date & Calendar Calculator Zod Schemas
// ============================================================================
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const dateToolInputSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('calculate_deadline'),
    start_date: z.string().regex(isoDateRegex, 'start_date must be YYYY-MM-DD'),
    offset_days: z.number().int().min(0).max(3650),
  }),
  z.object({
    action: z.literal('days_between_dates'),
    from_date: z.string().regex(isoDateRegex, 'from_date must be YYYY-MM-DD'),
    to_date: z.string().regex(isoDateRegex, 'to_date must be YYYY-MM-DD'),
  }),
  z.object({
    action: z.literal('check_approaching_deadlines'),
    reference_date: z.string().regex(isoDateRegex, 'reference_date must be YYYY-MM-DD').optional(),
    warning_threshold_days: z.number().int().min(1).max(30).default(2),
    tasks: z.array(
      z.object({
        id: z.string().optional(),
        title: z.string(),
        due_date: z.string().regex(isoDateRegex),
        priority: z.string().optional(),
      })
    ),
  }),
  z.object({
    action: z.literal('suggest_task_schedule'),
    start_date: z.string().regex(isoDateRegex, 'start_date must be YYYY-MM-DD'),
    total_days: z.number().int().min(1).max(365),
    tasks: z.array(
      z.object({
        title: z.string(),
        priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
        step_order: z.number().int().min(1).optional(),
      })
    ).min(1),
  }),
]);

export const dateToolOutputSchema = z.object({
  ok: z.boolean(),
  action: z.string(),
  result: z.any(),
  summary: z.string(),
});

