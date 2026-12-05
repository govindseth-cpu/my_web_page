import { getSupabaseClient } from '../config/supabase.js';
import { supabaseToolInputSchema, supabaseToolOutputSchema } from '../validators/toolValidator.js';

/**
 * TOOL 1: Supabase Task Manager
 * Executes real PostgreSQL reads/writes via Supabase.
 * Never claims success unless Supabase actually confirms the operation.
 */
export async function executeSupabaseTaskTool(rawInput) {
  const startedAt = Date.now();
  try {
    const input = supabaseToolInputSchema.parse(rawInput);
    const supabase = getSupabaseClient();
    let data = null;
    let count = 0;
    let message = '';

    switch (input.action) {
      case 'create_task': {
        const { data: created, error } = await supabase
          .from('tasks')
          .insert({
            goal_id: input.goal_id,
            user_id: input.user_id,
            title: input.title,
            description: input.description,
            priority: input.priority,
            due_date: input.due_date,
            status: input.status,
            step_order: input.step_order,
          })
          .select()
          .single();

        if (error) throw new Error(`Supabase create_task failed: ${error.message}`);
        data = created;
        count = 1;
        message = `Created task "${created.title}" in Supabase (id: ${created.id}).`;
        break;
      }

      case 'read_tasks': {
        let query = supabase
          .from('tasks')
          .select('*')
          .eq('user_id', input.user_id)
          .order('step_order', { ascending: true })
          .order('created_at', { ascending: false });

        if (input.goal_id) {
          query = query.eq('goal_id', input.goal_id);
        }

        const { data: rows, error } = await query;
        if (error) throw new Error(`Supabase read_tasks failed: ${error.message}`);
        data = rows || [];
        count = data.length;
        message = `Retrieved ${count} task(s) from Supabase.`;
        break;
      }

      case 'update_task_status': {
        const updatePayload = {
          status: input.status,
        };
        if (input.result_summary !== undefined) {
          updatePayload.result_summary = input.result_summary;
        }
        if (input.retry_count !== undefined) {
          updatePayload.retry_count = input.retry_count;
        }

        const { data: updated, error } = await supabase
          .from('tasks')
          .update(updatePayload)
          .eq('id', input.task_id)
          .eq('user_id', input.user_id)
          .select()
          .single();

        if (error) throw new Error(`Supabase update_task_status failed: ${error.message}`);
        data = updated;
        count = 1;
        message = `Updated task "${updated.title}" status to "${updated.status}".`;
        break;
      }

      case 'save_execution_history': {
        const { data: logRow, error } = await supabase
          .from('agent_logs')
          .insert({
            goal_id: input.goal_id,
            task_id: input.task_id || null,
            step_phase: input.step_phase,
            thinking_summary: input.thinking_summary || null,
            tool_name: input.tool_name,
            input: input.input,
            output: input.output,
            status: input.status,
            execution_time: input.execution_time,
            is_simulated: input.is_simulated,
          })
          .select()
          .single();

        if (error) throw new Error(`Supabase save_execution_history failed: ${error.message}`);
        data = logRow;
        count = 1;
        message = `Saved agent execution log (${logRow.tool_name}: ${logRow.status}).`;
        break;
      }

      case 'retrieve_previous_goals': {
        const { data: goals, error } = await supabase
          .from('goals')
          .select('*, tasks(*)')
          .eq('user_id', input.user_id)
          .order('created_at', { ascending: false })
          .limit(input.limit);

        if (error) throw new Error(`Supabase retrieve_previous_goals failed: ${error.message}`);
        data = goals || [];
        count = data.length;
        message = `Retrieved ${count} previous goal(s) from Supabase.`;
        break;
      }
    }

    const output = supabaseToolOutputSchema.parse({
      ok: true,
      action: input.action,
      data,
      count,
      message,
    });

    return {
      toolName: 'supabase_task_manager',
      input,
      output,
      status: 'success',
      execution_time: Math.max(1, Date.now() - startedAt),
      is_simulated: false,
    };
  } catch (error) {
    return {
      toolName: 'supabase_task_manager',
      input: rawInput,
      output: {
        ok: false,
        error: error.message,
        code: error.code || 'TOOL_EXECUTION_ERROR',
      },
      status: 'failed',
      statusCode: error.statusCode || 500,
      errorObj: error,
      execution_time: Math.max(1, Date.now() - startedAt),
      is_simulated: false,
    };
  }
}

export const supabaseTaskToolDeclaration = {
  name: 'supabase_task_manager',
  description:
    'Manages persistent tasks, execution history logs, and previous goals in Supabase PostgreSQL.',
  parameters: {
    type: 'OBJECT',
    properties: {
      action: {
        type: 'STRING',
        enum: [
          'create_task',
          'read_tasks',
          'update_task_status',
          'save_execution_history',
          'retrieve_previous_goals',
        ],
        description: 'Database operation to perform.',
      },
      goal_id: { type: 'STRING', description: 'UUID of the goal.' },
      user_id: { type: 'STRING', description: 'UUID of the authenticated user.' },
      task_id: { type: 'STRING', description: 'UUID of the task.' },
      title: { type: 'STRING', description: 'Task title.' },
      description: { type: 'STRING', description: 'Task description.' },
      priority: {
        type: 'STRING',
        enum: ['low', 'medium', 'high', 'critical'],
      },
      due_date: { type: 'STRING', description: 'Due date YYYY-MM-DD.' },
      status: {
        type: 'STRING',
        enum: ['pending', 'approved', 'running', 'completed', 'failed', 'replanned'],
      },
      result_summary: { type: 'STRING', description: 'Summary of task execution outcome.' },
      retry_count: { type: 'INTEGER' },
      step_order: { type: 'INTEGER' },
    },
    required: ['action'],
  },
};
