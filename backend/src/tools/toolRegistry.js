import {
  executeDateCalculatorTool,
  dateCalculatorToolDeclaration,
} from './dateCalculatorTool.js';
import {
  executeSupabaseTaskTool,
  supabaseTaskToolDeclaration,
} from './supabaseTaskTool.js';

export const TOOL_DECLARATIONS = [
  supabaseTaskToolDeclaration,
  dateCalculatorToolDeclaration,
];

export async function dispatchToolCall(toolName, args) {
  switch (toolName) {
    case 'supabase_task_manager':
      return executeSupabaseTaskTool(args);
    case 'date_calendar_calculator':
      return executeDateCalculatorTool(args);
    default:
      return {
        toolName,
        input: args,
        output: {
          ok: false,
          error: `Unknown or unauthorized tool requested: ${toolName}`,
        },
        status: 'failed',
        execution_time: 1,
        is_simulated: false,
      };
  }
}

