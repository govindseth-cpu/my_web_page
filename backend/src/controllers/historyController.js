import { getSupabaseClient } from '../config/supabase.js';
import { dispatchToolCall } from '../tools/toolRegistry.js';

export async function getHistory(req, res) {
  const supabase = getSupabaseClient();
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const goalsResult = await dispatchToolCall('supabase_task_manager', {
    action: 'retrieve_previous_goals',
    user_id: req.user.id,
    limit,
  });

  if (!goalsResult.output?.ok) {
    if (goalsResult.errorObj) throw goalsResult.errorObj;
    throw new Error(goalsResult.output?.error || 'Failed to retrieve history');
  }

  const goals = goalsResult.output.data || [];
  const goalIds = goals.map((g) => g.id);

  let logsByGoal = {};
  if (goalIds.length > 0) {
    const { data: logs, error } = await supabase
      .from('agent_logs')
      .select('*')
      .in('goal_id', goalIds)
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(`Failed to retrieve execution logs: ${error.message}`);
    }

    for (const log of logs || []) {
      if (!logsByGoal[log.goal_id]) logsByGoal[log.goal_id] = [];
      logsByGoal[log.goal_id].push(log);
    }
  }

  const enrichedGoals = goals.map((g) => ({
    ...g,
    tasks: (g.tasks || []).sort((a, b) => (a.step_order || 0) - (b.step_order || 0)),
    logs: logsByGoal[g.id] || [],
  }));

  res.status(200).json({
    success: true,
    data: {
      goals: enrichedGoals,
    },
  });
}
