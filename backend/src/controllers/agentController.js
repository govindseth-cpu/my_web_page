import {
  planSchema,
  approveSchema,
  executeSchema,
  replanSchema,
} from '../validators/agentValidator.js';
import {
  createGoalPlan,
  approveGoalPlan,
  executeApprovedPlan,
  replanGoalTasks,
} from '../agents/taskPilotAgent.js';
import { getSupabaseClient } from '../config/supabase.js';
import { AuthError, NotFoundError } from '../utils/errors.js';

export async function plan(req, res) {
  const input = planSchema.parse(req.body);
  const result = await createGoalPlan(req.user.id, input);
  res.status(201).json({
    success: true,
    data: result,
  });
}

export async function approve(req, res) {
  const input = approveSchema.parse(req.body);
  const result = await approveGoalPlan(req.user.id, input);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function execute(req, res) {
  const input = executeSchema.parse(req.body);
  const result = await executeApprovedPlan(req.user.id, input);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function replan(req, res) {
  const input = replanSchema.parse(req.body);
  const result = await replanGoalTasks(req.user.id, input);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getGoalLogs(req, res) {
  const { goalId } = req.params;
  const supabase = getSupabaseClient();

  const { data: goal, error: goalErr } = await supabase
    .from('goals')
    .select('id, user_id')
    .eq('id', goalId)
    .single();

  if (goalErr || !goal) {
    throw new NotFoundError('Goal not found');
  }
  if (goal.user_id !== req.user.id) {
    throw new AuthError('Forbidden', 403);
  }

  const { data: logs, error } = await supabase
    .from('agent_logs')
    .select('*')
    .eq('goal_id', goalId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch agent logs: ${error.message}`);
  }

  res.status(200).json({
    success: true,
    data: {
      goalId,
      logs: logs || [],
    },
  });
}

