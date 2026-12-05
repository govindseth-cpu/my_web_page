import { z } from 'zod';

const priorityEnum = z.enum(['low', 'medium', 'high', 'critical']);
const statusEnum = z.enum(['pending', 'approved', 'running', 'completed', 'failed', 'replanned']);

export const planSchema = z.object({
  goalText: z
    .string({ required_error: 'Goal description is required' })
    .trim()
    .min(5, 'Please describe your goal in at least 5 characters')
    .max(2000, 'Goal text cannot exceed 2000 characters'),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD')
    .optional(),
  targetDays: z.number().int().min(1).max(365).optional(),
});

export const editableTaskSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1500).default(''),
  priority: priorityEnum.default('medium'),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD'),
  step_order: z.number().int().min(1).default(1),
  tool_hint: z
    .enum(['supabase_task_manager', 'date_calendar_calculator'])
    .default('supabase_task_manager'),
});

export const approveSchema = z.object({
  goalId: z.string().uuid('Valid goalId is required'),
  tasks: z.array(editableTaskSchema).min(1, 'At least one task is required for approval'),
  explicitApproval: z.literal(true, {
    errorMap: () => ({ message: 'Explicit user approval is required before execution' }),
  }),
});

export const executeSchema = z.object({
  goalId: z.string().uuid('Valid goalId is required'),
  simulateRecoverableFailure: z.boolean().optional().default(false),
  maxRetries: z.number().int().min(0).max(3).optional().default(2),
});

export const replanSchema = z.object({
  goalId: z.string().uuid('Valid goalId is required'),
  failedTaskId: z.string().uuid().optional(),
  failureReason: z.string().trim().min(3).max(1000),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(1500).optional(),
  priority: priorityEnum.optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: statusEnum.optional(),
  result_summary: z.string().max(2000).optional(),
});

