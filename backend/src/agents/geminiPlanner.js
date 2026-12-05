import { z } from 'zod';
import { getGeminiClient, getGeminiModelName } from '../config/gemini.js';
import { TOOL_DECLARATIONS } from '../tools/toolRegistry.js';
import { AppError } from '../utils/errors.js';

async function generateWithRetry(ai, params, maxRetries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await ai.models.generateContent(params);
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || '');
      const isTransient =
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand');
      if (!isTransient || attempt === maxRetries) {
        if (isTransient) {
          throw new AppError(
            'Gemini AI is temporarily experiencing high demand. Please retry in a few seconds.',
            503,
            'AI_TEMPORARILY_UNAVAILABLE'
          );
        }
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  throw lastError;
}

const toolHintSchema = z.preprocess(
  (v) => (v === 'date_calendar_calculator' ? 'date_calendar_calculator' : 'supabase_task_manager'),
  z.enum(['supabase_task_manager', 'date_calendar_calculator'])
);

const generatedPlanSchema = z.object({
  plan_summary: z.string().min(5),
  target_days: z.number().int().min(1).max(365),
  thinking_summary: z.string().min(5),
  tasks: z
    .array(
      z.object({
        title: z.string().min(2).max(200),
        description: z.string().min(2).max(1500),
        priority: z.enum(['low', 'medium', 'high', 'critical']),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        step_order: z.number().int().min(1),
        tool_hint: toolHintSchema,
      })
    )
    .min(2)
    .max(12),
});

const replanResponseSchema = z.object({
  thinking_summary: z.string(),
  recovery_strategy: z.string(),
  replacement_tasks: z
    .array(
      z.object({
        title: z.string().min(2).max(200),
        description: z.string().min(2).max(1500),
        priority: z.enum(['low', 'medium', 'high', 'critical']),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        tool_hint: toolHintSchema,
      })
    )
    .min(1)
    .max(3),
});

const finalReportSchema = z.object({
  executive_summary: z.string(),
  accomplishments: z.array(z.string()),
  failures_and_recoveries: z.array(z.string()),
  deadline_assessment: z.string(),
  next_recommendations: z.array(z.string()),
});

function extractJson(text) {
  const cleaned = text.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

export async function generateGoalPlan({ goalText, startDate, targetDays }) {
  const ai = getGeminiClient();
  const model = getGeminiModelName();
  const today = startDate || new Date().toISOString().slice(0, 10);

  const systemInstruction = `You are TaskPilot AI, a senior autonomous task planning agent.
Given a user's goal and start date (${today}), decompose the goal into 4 to 7 concrete, actionable, sequential tasks.
Assign realistic priorities (low, medium, high, critical), accurate ISO due dates (YYYY-MM-DD) starting from ${today}, and specify which tool_hint applies best ('date_calendar_calculator' for scheduling/deadline analysis steps, 'supabase_task_manager' for persistence/milestone execution steps).
Return ONLY valid JSON matching the requested schema.`;

  const prompt = `User Goal: "${goalText}"
Start Date: ${today}
${targetDays ? `Requested Timeframe: ${targetDays} days` : 'Infer timeframe from the goal (default 3 to 7 days if unspecified).'}

Generate a structured JSON object with:
- plan_summary (string)
- target_days (integer >= 1)
- thinking_summary (string explaining your planning reasoning)
- tasks: array of { title, description, priority, due_date (YYYY-MM-DD), step_order (1..N), tool_hint }`;

  const response = await generateWithRetry(ai, {
    model,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      temperature: 0.3,
    },
  });

  const parsed = extractJson(response.text || '{}');
  return generatedPlanSchema.parse(parsed);
}

/**
 * Uses Gemini Function Calling to decide which tool & arguments to invoke for a task.
 */
export async function selectNextToolAction({ goalText, task, todayDate, goalId, userId }) {
  const ai = getGeminiClient();
  const model = getGeminiModelName();

  const prompt = `You are executing task step #${task.step_order} for goal: "${goalText}".
Current Date: ${todayDate}
Goal ID: ${goalId}
User ID: ${userId}
Task ID: ${task.id}
Task Title: "${task.title}"
Task Description: "${task.description}"
Priority: ${task.priority}
Due Date: ${task.due_date}
Preferred Tool Hint: ${task.tool_hint}

Select the most appropriate tool call to advance or verify this task:
- Use 'date_calendar_calculator' (action 'check_approaching_deadlines' or 'days_between_dates') when verifying deadlines/schedule pressure.
- Use 'supabase_task_manager' (action 'update_task_status' with status 'completed' and a concise result_summary) when persisting task completion.`;

  const response = await generateWithRetry(ai, {
    model,
    contents: prompt,
    config: {
      systemInstruction:
        'You are the TaskPilot AI Execution Agent. Always emit a valid function call from the provided tool declarations and never output arbitrary code.',
      tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
      temperature: 0.2,
    },
  });

  const calls = response.functionCalls || [];
  const partTexts = (response.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text)
    .filter(Boolean)
    .join(' ')
    .trim();
  const textReasoning =
    partTexts ||
    `Evaluated step "${task.title}" (due ${task.due_date}, priority ${task.priority}) and selected tool execution.`;

  return {
    thinkingSummary: textReasoning,
    functionCalls: calls,
  };
}

export async function generateReplan({ goalText, failedTask, failureReason, startDate }) {
  const ai = getGeminiClient();
  const model = getGeminiModelName();
  const today = startDate || new Date().toISOString().slice(0, 10);

  const prompt = `A task failed during autonomous execution. Replan safely so the user still achieves their goal.
Goal: "${goalText}"
Current Date: ${today}
Failed Task: "${failedTask?.title || 'Unknown task'}" (Priority: ${failedTask?.priority || 'high'}, Due: ${failedTask?.due_date || today})
Failure Reason: "${failureReason}"

Return ONLY valid JSON with:
- thinking_summary (string)
- recovery_strategy (string)
- replacement_tasks: 1 to 2 actionable recovery tasks with { title, description, priority ('low'|'medium'|'high'|'critical'), due_date (YYYY-MM-DD), tool_hint ('supabase_task_manager' | 'date_calendar_calculator') }`;

  const response = await generateWithRetry(ai, {
    model,
    contents: prompt,
    config: {
      systemInstruction:
        'You are TaskPilot AI Recovery Planner. Generate concise, realistic fallback steps in JSON.',
      responseMimeType: 'application/json',
      temperature: 0.3,
    },
  });

  const parsed = extractJson(response.text || '{}');
  return replanResponseSchema.parse(parsed);
}

export async function generateFinalReport({ goal, tasks, logs }) {
  const ai = getGeminiClient();
  const model = getGeminiModelName();

  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const failedCount = tasks.filter((t) => t.status === 'failed').length;
  const replannedCount = tasks.filter((t) => t.status === 'replanned').length;
  const simulatedLogs = logs.filter((l) => l.is_simulated);

  const prompt = `Generate a grounded final execution report based ONLY on these real execution facts:
Goal: "${goal.goal_text}"
Goal Status: ${goal.status}
Task Counts: total=${tasks.length}, completed=${completedCount}, failed=${failedCount}, replanned=${replannedCount}
Simulated Failure Events Count: ${simulatedLogs.length}

Tasks:
${tasks.map((t) => `- [${t.status}] ${t.title} (due ${t.due_date}, priority ${t.priority}) -> ${t.result_summary || 'No summary'}`).join('\n')}

Execution Logs Summary:
${logs.map((l) => `- ${l.tool_name} [${l.status}] (${l.execution_time}ms, simulated=${l.is_simulated}): ${l.thinking_summary || ''}`).join('\n')}

IMPORTANT: Never claim a task succeeded if its status is failed. Clearly distinguish any simulated failure event from real tool executions.
Return ONLY valid JSON with:
- executive_summary (string)
- accomplishments (string[])
- failures_and_recoveries (string[])
- deadline_assessment (string)
- next_recommendations (string[])`;

  const response = await generateWithRetry(ai, {
    model,
    contents: prompt,
    config: {
      systemInstruction:
        'You are TaskPilot AI Reporting Engine. Only report observed tool outcomes and task statuses.',
      responseMimeType: 'application/json',
      temperature: 0.2,
    },
  });

  const parsed = extractJson(response.text || '{}');
  return finalReportSchema.parse(parsed);
}

