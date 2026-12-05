import { getSupabaseClient } from '../config/supabase.js';
import { updateTaskSchema } from '../validators/agentValidator.js';
import { dispatchToolCall } from '../tools/toolRegistry.js';
import { NotFoundError, AuthError } from '../utils/errors.js';

export async function listTasks(req, res) {
  const { goalId } = req.query;
  const toolResult = await dispatchToolCall('supabase_task_manager', {
    action: 'read_tasks',
    user_id: req.user.id,
    goal_id: goalId || undefined,
  });

  if (!toolResult.output?.ok) {
    if (toolResult.errorObj) throw toolResult.errorObj;
    throw new Error(toolResult.output?.error || 'Failed to retrieve tasks');
  }

  const tasks = toolResult.output.data || [];

  // Also calculate deadline urgency using real DateCalculatorTool when tasks exist
  let deadlineSummary = null;
  if (tasks.length > 0) {
    const validTasks = tasks
      .filter((t) => t.due_date)
      .map((t) => ({
        id: t.id,
        title: t.title,
        due_date: String(t.due_date).slice(0, 10),
        priority: t.priority,
      }));
    if (validTasks.length > 0) {
      const dateCheck = await dispatchToolCall('date_calendar_calculator', {
        action: 'check_approaching_deadlines',
        warning_threshold_days: 2,
        tasks: validTasks,
      });
      if (dateCheck.output?.ok) {
        deadlineSummary = dateCheck.output.result;
      }
    }
  }

  res.status(200).json({
    success: true,
    data: {
      tasks,
      deadlineSummary,
    },
  });
}

export async function updateTask(req, res) {
  const { id } = req.params;
  const updates = updateTaskSchema.parse(req.body);
  const supabase = getSupabaseClient();

  const { data: existing, error: findErr } = await supabase
    .from('tasks')
    .select('*')
    .eq('id', id)
    .single();

  if (findErr || !existing) {
    throw new NotFoundError('Task not found');
  }
  if (existing.user_id !== req.user.id) {
    throw new AuthError('You do not have permission to update this task', 403);
  }

  const { data: updated, error } = await supabase
    .from('tasks')
    .update(updates)
    .eq('id', id)
    .eq('user_id', req.user.id)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update task: ${error.message}`);
  }

  res.status(200).json({
    success: true,
    data: { task: updated },
  });
}
