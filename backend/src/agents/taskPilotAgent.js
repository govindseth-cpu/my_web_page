import { getSupabaseClient } from '../config/supabase.js';
import { AuthError, NotFoundError, ValidationError } from '../utils/errors.js';
import { dispatchToolCall } from '../tools/toolRegistry.js';
import {
  generateFinalReport,
  generateGoalPlan,
  generateReplan,
  selectNextToolAction,
} from './geminiPlanner.js';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

async function recordLog({
  goalId,
  taskId = null,
  stepPhase = 'execution',
  thinkingSummary = '',
  toolResult,
  overrideStatus = null,
}) {
  const status = overrideStatus || toolResult.status;
  return dispatchToolCall('supabase_task_manager', {
    action: 'save_execution_history',
    goal_id: goalId,
    task_id: taskId,
    step_phase: stepPhase,
    thinking_summary: thinkingSummary,
    tool_name: toolResult.toolName,
    input: toolResult.input || {},
    output: toolResult.output || {},
    status,
    execution_time: toolResult.execution_time || 0,
    is_simulated: Boolean(toolResult.is_simulated),
  });
}

async function getOwnedGoal(userId, goalId) {
  const supabase = getSupabaseClient();
  const { data: goal, error } = await supabase
    .from('goals')
    .select('*')
    .eq('id', goalId)
    .single();

  if (error || !goal) {
    throw new NotFoundError('Goal not found');
  }
  if (goal.user_id !== userId) {
    throw new AuthError('You do not have permission to access this goal', 403);
  }
  return goal;
}

/**
 * Step 1-3 of Agent Pipeline:
 * Understand Goal -> Gemini AI Planner -> Date Calculator verification -> Persist Plan
 */
export async function createGoalPlan(userId, { goalText, startDate, targetDays }) {
  const supabase = getSupabaseClient();
  const effectiveStartDate = startDate || todayIso();

  // 1. Call Gemini AI Planner
  const planStartedAt = Date.now();
  const aiPlan = await generateGoalPlan({
    goalText,
    startDate: effectiveStartDate,
    targetDays,
  });
  const planDuration = Math.max(1, Date.now() - planStartedAt);

  // 2. Validate & align schedule using REAL DateCalculatorTool
  const scheduleToolResult = await dispatchToolCall('date_calendar_calculator', {
    action: 'suggest_task_schedule',
    start_date: effectiveStartDate,
    total_days: aiPlan.target_days,
    tasks: aiPlan.tasks.map((t) => ({
      title: t.title,
      priority: t.priority,
      step_order: t.step_order,
    })),
  });

  const scheduleMap = new Map();
  if (scheduleToolResult.output?.ok && Array.isArray(scheduleToolResult.output.result?.schedule)) {
    for (const item of scheduleToolResult.output.result.schedule) {
      scheduleMap.set(item.title, item.suggested_due_date);
    }
  }

  // 3. Persist Goal in Supabase
  const { data: goal, error: goalError } = await supabase
    .from('goals')
    .insert({
      user_id: userId,
      goal_text: goalText,
      status: 'planned',
      plan_summary: aiPlan.plan_summary,
      target_days: aiPlan.target_days,
    })
    .select()
    .single();

  if (goalError) {
    throw new Error(`Failed to persist goal in Supabase: ${goalError.message}`);
  }

  // 4. Persist each planned task via SupabaseTaskManagerTool
  const createdTasks = [];
  for (const task of aiPlan.tasks) {
    const dueDate = scheduleMap.get(task.title) || task.due_date;
    const createRes = await dispatchToolCall('supabase_task_manager', {
      action: 'create_task',
      goal_id: goal.id,
      user_id: userId,
      title: task.title,
      description: task.description,
      priority: task.priority,
      due_date: dueDate,
      status: 'pending',
      step_order: task.step_order,
    });

    if (createRes.output?.ok && createRes.output.data) {
      // Persist tool_hint column directly as well
      await supabase
        .from('tasks')
        .update({ tool_hint: task.tool_hint })
        .eq('id', createRes.output.data.id);
      createdTasks.push({ ...createRes.output.data, tool_hint: task.tool_hint });
    }
  }

  // 5. Save Planning & Date Calculator logs
  await recordLog({
    goalId: goal.id,
    stepPhase: 'planning',
    thinkingSummary: aiPlan.thinking_summary,
    toolResult: {
      toolName: 'gemini_ai_planner',
      input: { goalText, startDate: effectiveStartDate, targetDays: aiPlan.target_days },
      output: { ok: true, tasks_generated: createdTasks.length, plan_summary: aiPlan.plan_summary },
      status: 'success',
      execution_time: planDuration,
      is_simulated: false,
    },
  });

  await recordLog({
    goalId: goal.id,
    stepPhase: 'planning',
    thinkingSummary: 'Verified multi-day task dates using real Date & Calendar Calculator tool.',
    toolResult: scheduleToolResult,
  });

  const { data: logs } = await supabase
    .from('agent_logs')
    .select('*')
    .eq('goal_id', goal.id)
    .order('created_at', { ascending: true });

  return {
    goal,
    tasks: createdTasks,
    thinking_summary: aiPlan.thinking_summary,
    logs: logs || [],
  };
}

/**
 * Step 4 of Agent Pipeline:
 * Explicit User Approval & Edits before Execution
 */
export async function approveGoalPlan(userId, { goalId, tasks, explicitApproval }) {
  if (!explicitApproval) {
    throw new ValidationError('Explicit user approval is required before agent execution.');
  }

  const supabase = getSupabaseClient();
  const goal = await getOwnedGoal(userId, goalId);

  // Remove old pending tasks for this goal and replace with user-reviewed/edited tasks
  const { error: deleteErr } = await supabase
    .from('tasks')
    .delete()
    .eq('goal_id', goal.id)
    .eq('user_id', userId);

  if (deleteErr) {
    throw new Error(`Failed to update tasks during approval: ${deleteErr.message}`);
  }

  const rowsToInsert = tasks.map((t, index) => ({
    goal_id: goal.id,
    user_id: userId,
    title: t.title,
    description: t.description || '',
    priority: t.priority,
    due_date: t.due_date,
    status: 'approved',
    step_order: t.step_order || index + 1,
    tool_hint: t.tool_hint || 'supabase_task_manager',
  }));

  const { data: savedTasks, error: insertErr } = await supabase
    .from('tasks')
    .insert(rowsToInsert)
    .select()
    .order('step_order', { ascending: true });

  if (insertErr) {
    throw new Error(`Failed to save approved tasks: ${insertErr.message}`);
  }

  const { data: updatedGoal, error: goalErr } = await supabase
    .from('goals')
    .update({ status: 'approved' })
    .eq('id', goal.id)
    .select()
    .single();

  if (goalErr) {
    throw new Error(`Failed to update goal approval status: ${goalErr.message}`);
  }

  await recordLog({
    goalId: goal.id,
    stepPhase: 'approval',
    thinkingSummary: `User explicitly approved ${savedTasks.length} task(s) for autonomous execution.`,
    toolResult: {
      toolName: 'supabase_task_manager',
      input: { action: 'approve_plan', task_count: savedTasks.length },
      output: { ok: true, approved_task_ids: savedTasks.map((t) => t.id) },
      status: 'success',
      execution_time: 12,
      is_simulated: false,
    },
  });

  return {
    goal: updatedGoal,
    tasks: savedTasks,
  };
}

/**
 * Steps 5-10 of Agent Pipeline:
 * Orchestrator -> Tool Selection -> Execution -> Evaluation -> Retry/Replan -> Final Report
 */
export async function executeApprovedPlan(
  userId,
  { goalId, simulateRecoverableFailure = false, maxRetries = 2 }
) {
  const supabase = getSupabaseClient();
  const goal = await getOwnedGoal(userId, goalId);

  if (!['approved', 'replanned', 'executing'].includes(goal.status)) {
    throw new ValidationError(
      `Goal must be explicitly approved before execution (current status: "${goal.status}").`
    );
  }

  await supabase.from('goals').update({ status: 'executing' }).eq('id', goal.id);

  // Read approved/pending tasks
  const readRes = await dispatchToolCall('supabase_task_manager', {
    action: 'read_tasks',
    user_id: userId,
    goal_id: goal.id,
  });

  await recordLog({
    goalId: goal.id,
    stepPhase: 'orchestration',
    thinkingSummary: 'Loaded approved task queue from Supabase.',
    toolResult: readRes,
  });

  const tasks = (readRes.output?.data || []).filter((t) =>
    ['approved', 'pending', 'replanned'].includes(t.status)
  );

  if (tasks.length === 0) {
    throw new ValidationError('No approved or pending tasks found to execute for this goal.');
  }

  // Real Date Calculator Check across all tasks
  const today = todayIso();
  const deadlineCheckRes = await dispatchToolCall('date_calendar_calculator', {
    action: 'check_approaching_deadlines',
    reference_date: today,
    warning_threshold_days: 2,
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      due_date: t.due_date,
      priority: t.priority,
    })),
  });

  await recordLog({
    goalId: goal.id,
    stepPhase: 'deadline_audit',
    thinkingSummary:
      deadlineCheckRes.output?.summary || 'Evaluated approaching deadlines using Date Calculator.',
    toolResult: deadlineCheckRes,
  });

  const deadlineMap = new Map();
  for (const ev of deadlineCheckRes.output?.result?.evaluations || []) {
    if (ev.id) deadlineMap.set(ev.id, ev);
  }

  let simulatedFailureInjected = false;

  for (let i = 0; i < tasks.length; i += 1) {
    const task = tasks[i];

    // Mark running in Supabase
    const runningRes = await dispatchToolCall('supabase_task_manager', {
      action: 'update_task_status',
      task_id: task.id,
      user_id: userId,
      status: 'running',
    });

    await recordLog({
      goalId: goal.id,
      taskId: task.id,
      stepPhase: 'task_start',
      thinkingSummary: `Starting step #${task.step_order}: "${task.title}".`,
      toolResult: runningRes,
      overrideStatus: 'running',
    });

    // Optional hackathon demo: Inject a clearly labeled SIMULATED recoverable failure on step 2
    if (simulateRecoverableFailure && !simulatedFailureInjected && i === Math.min(1, tasks.length - 1)) {
      simulatedFailureInjected = true;
      const simReason =
        '[SIMULATED FAILURE] Transient upstream sync timeout while scheduling milestone.';

      await recordLog({
        goalId: goal.id,
        taskId: task.id,
        stepPhase: 'error_detection',
        thinkingSummary: `Detected simulated recoverable failure on "${task.title}". Starting bounded retry (max ${maxRetries}).`,
        toolResult: {
          toolName: 'simulated_fault_injector',
          input: { task_id: task.id, title: task.title, mode: 'recoverable_demo' },
          output: {
            ok: false,
            is_simulated: true,
            error: simReason,
          },
          status: 'simulated_failure',
          execution_time: 18,
          is_simulated: true,
        },
        overrideStatus: 'simulated_failure',
      });

      // Bounded retry attempts
      for (let attempt = 1; attempt <= Math.min(1, maxRetries); attempt += 1) {
        const retryUpdate = await dispatchToolCall('supabase_task_manager', {
          action: 'update_task_status',
          task_id: task.id,
          user_id: userId,
          status: 'running',
          retry_count: attempt,
          result_summary: `Retry attempt ${attempt} after simulated failure.`,
        });

        await recordLog({
          goalId: goal.id,
          taskId: task.id,
          stepPhase: 'retry',
          thinkingSummary: `Retry #${attempt} for "${task.title}" triggered.`,
          toolResult: retryUpdate,
          overrideStatus: 'retrying',
        });
      }

      // Automatic Gemini Replanning
      const replanStart = Date.now();
      const replan = await generateReplan({
        goalText: goal.goal_text,
        failedTask: task,
        failureReason: simReason,
        startDate: today,
      });

      // Mark original task replanned
      await dispatchToolCall('supabase_task_manager', {
        action: 'update_task_status',
        task_id: task.id,
        user_id: userId,
        status: 'replanned',
        retry_count: 1,
        result_summary: `Replanned after simulated failure: ${replan.recovery_strategy}`,
      });

      await recordLog({
        goalId: goal.id,
        taskId: task.id,
        stepPhase: 'replanning',
        thinkingSummary: `${replan.thinking_summary} Strategy: ${replan.recovery_strategy}`,
        toolResult: {
          toolName: 'gemini_ai_replanner',
          input: { failed_task_id: task.id, failure_reason: simReason },
          output: { ok: true, recovery_strategy: replan.recovery_strategy, new_tasks: replan.replacement_tasks.length },
          status: 'replanned',
          execution_time: Math.max(1, Date.now() - replanStart),
          is_simulated: false,
        },
        overrideStatus: 'replanned',
      });

      // Insert & execute replacement recovery task(s) via real Supabase tool
      for (let rIdx = 0; rIdx < replan.replacement_tasks.length; rIdx += 1) {
        const rec = replan.replacement_tasks[rIdx];
        const createRecRes = await dispatchToolCall('supabase_task_manager', {
          action: 'create_task',
          goal_id: goal.id,
          user_id: userId,
          title: `[Recovery] ${rec.title}`,
          description: rec.description,
          priority: rec.priority,
          due_date: rec.due_date,
          status: 'running',
          step_order: task.step_order * 10 + rIdx + 1,
        });

        await recordLog({
          goalId: goal.id,
          taskId: createRecRes.output?.data?.id || task.id,
          stepPhase: 'recovery_execution',
          thinkingSummary: `Created recovery task "${rec.title}" via Supabase Task Manager.`,
          toolResult: createRecRes,
        });

        if (createRecRes.output?.ok && createRecRes.output.data) {
          const recTask = createRecRes.output.data;
          const dateVerify = await dispatchToolCall('date_calendar_calculator', {
            action: 'days_between_dates',
            from_date: today,
            to_date: recTask.due_date,
          });
          await recordLog({
            goalId: goal.id,
            taskId: recTask.id,
            stepPhase: 'recovery_execution',
            thinkingSummary: dateVerify.output?.summary || 'Verified recovery schedule.',
            toolResult: dateVerify,
          });

          const recComplete = await dispatchToolCall('supabase_task_manager', {
            action: 'update_task_status',
            task_id: recTask.id,
            user_id: userId,
            status: dateVerify.output?.ok ? 'completed' : 'failed',
            result_summary: `Recovery executed cleanly. ${dateVerify.output?.summary || ''}`,
          });
          await recordLog({
            goalId: goal.id,
            taskId: recTask.id,
            stepPhase: 'recovery_execution',
            thinkingSummary: `Completed recovery task "${recTask.title}".`,
            toolResult: recComplete,
          });
        }
      }

      continue;
    }

    // Normal autonomous execution via Gemini Function Calling + Real Tools
    const aiSelection = await selectNextToolAction({
      goalText: goal.goal_text,
      task,
      todayDate: today,
      goalId: goal.id,
      userId,
    });

    const toolResults = [];
    let toolSucceeded = true;

    if (aiSelection.functionCalls.length > 0) {
      for (const call of aiSelection.functionCalls) {
        const sanitizedArgs = { ...(call.args || {}) };
        // Always enforce authenticated userId / goalId / taskId on server side
        if (call.name === 'supabase_task_manager') {
          sanitizedArgs.user_id = userId;
          sanitizedArgs.goal_id = goal.id;
          if (!sanitizedArgs.task_id && sanitizedArgs.action === 'update_task_status') {
            sanitizedArgs.task_id = task.id;
          }
        }
        const execResult = await dispatchToolCall(call.name, sanitizedArgs);
        toolResults.push(execResult);

        await recordLog({
          goalId: goal.id,
          taskId: task.id,
          stepPhase: 'tool_execution',
          thinkingSummary: aiSelection.thinkingSummary,
          toolResult: execResult,
        });

        if (!execResult.output?.ok) {
          toolSucceeded = false;
        }
      }
    }

    // Always verify deadline with DateCalculatorTool if Gemini didn't already call it
    const calledDateTool = toolResults.some((r) => r.toolName === 'date_calendar_calculator');
    if (!calledDateTool) {
      const dateRes = await dispatchToolCall('date_calendar_calculator', {
        action: 'days_between_dates',
        from_date: today,
        to_date: task.due_date,
      });
      toolResults.push(dateRes);
      await recordLog({
        goalId: goal.id,
        taskId: task.id,
        stepPhase: 'evaluation',
        thinkingSummary: `Verified timeline for "${task.title}": ${dateRes.output?.summary || ''}`,
        toolResult: dateRes,
      });
      if (!dateRes.output?.ok) toolSucceeded = false;
    }

    const deadlineInfo = deadlineMap.get(task.id);
    const urgencyNote = deadlineInfo ? ` Urgency: ${deadlineInfo.urgency} (${deadlineInfo.days_remaining}d left).` : '';
    const summaryText = toolSucceeded
      ? `Verified & executed via real tools.${urgencyNote}`
      : 'One or more tool calls failed during execution.';

    // Ensure final task status is persisted accurately (never claim success if tool failed)
    const alreadyCompleted = toolResults.some(
      (r) =>
        r.toolName === 'supabase_task_manager' &&
        r.input?.action === 'update_task_status' &&
        r.output?.ok &&
        r.output?.data?.status === 'completed'
    );

    if (!alreadyCompleted || !toolSucceeded) {
      const finalUpdate = await dispatchToolCall('supabase_task_manager', {
        action: 'update_task_status',
        task_id: task.id,
        user_id: userId,
        status: toolSucceeded ? 'completed' : 'failed',
        result_summary: summaryText,
      });
      await recordLog({
        goalId: goal.id,
        taskId: task.id,
        stepPhase: 'evaluation',
        thinkingSummary: summaryText,
        toolResult: finalUpdate,
      });
    }
  }

  // Reload all tasks and logs for grounded Final Report generation
  const { data: finalTasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('goal_id', goal.id)
    .order('step_order', { ascending: true });

  const { data: finalLogs } = await supabase
    .from('agent_logs')
    .select('*')
    .eq('goal_id', goal.id)
    .order('created_at', { ascending: true });

  const hasUnrecoveredFailure = (finalTasks || []).some((t) => t.status === 'failed');
  const finalGoalStatus = hasUnrecoveredFailure ? 'failed' : 'completed';

  const reportStart = Date.now();
  const report = await generateFinalReport({
    goal: { ...goal, status: finalGoalStatus },
    tasks: finalTasks || [],
    logs: finalLogs || [],
  });

  const reportPayload = {
    ...report,
    generated_at: new Date().toISOString(),
    metrics: {
      total_tasks: (finalTasks || []).length,
      completed: (finalTasks || []).filter((t) => t.status === 'completed').length,
      replanned: (finalTasks || []).filter((t) => t.status === 'replanned').length,
      failed: (finalTasks || []).filter((t) => t.status === 'failed').length,
      simulated_failures: (finalLogs || []).filter((l) => l.is_simulated).length,
      real_tool_calls: (finalLogs || []).filter((l) => !l.is_simulated).length,
    },
  };

  const { data: completedGoal } = await supabase
    .from('goals')
    .update({
      status: finalGoalStatus,
      final_report: reportPayload,
    })
    .eq('id', goal.id)
    .select()
    .single();

  await recordLog({
    goalId: goal.id,
    stepPhase: 'final_report',
    thinkingSummary: 'Generated grounded AI final report from verified Supabase task and tool logs.',
    toolResult: {
      toolName: 'gemini_report_synthesizer',
      input: { goal_id: goal.id, task_count: (finalTasks || []).length },
      output: { ok: true, goal_status: finalGoalStatus },
      status: 'success',
      execution_time: Math.max(1, Date.now() - reportStart),
      is_simulated: false,
    },
  });

  const { data: allLogs } = await supabase
    .from('agent_logs')
    .select('*')
    .eq('goal_id', goal.id)
    .order('created_at', { ascending: true });

  return {
    goal: completedGoal,
    tasks: finalTasks || [],
    logs: allLogs || [],
    final_report: reportPayload,
  };
}

/**
 * On-demand Replan endpoint handler
 */
export async function replanGoalTasks(userId, { goalId, failedTaskId, failureReason }) {
  const supabase = getSupabaseClient();
  const goal = await getOwnedGoal(userId, goalId);

  let failedTask = null;
  if (failedTaskId) {
    const { data } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', failedTaskId)
      .eq('goal_id', goal.id)
      .single();
    failedTask = data;
  }

  const replanStart = Date.now();
  const replan = await generateReplan({
    goalText: goal.goal_text,
    failedTask,
    failureReason,
    startDate: todayIso(),
  });

  if (failedTask) {
    await dispatchToolCall('supabase_task_manager', {
      action: 'update_task_status',
      task_id: failedTask.id,
      user_id: userId,
      status: 'replanned',
      result_summary: `Replanned: ${replan.recovery_strategy}`,
    });
  }

  const createdRecoveryTasks = [];
  for (let i = 0; i < replan.replacement_tasks.length; i += 1) {
    const rec = replan.replacement_tasks[i];
    const createRes = await dispatchToolCall('supabase_task_manager', {
      action: 'create_task',
      goal_id: goal.id,
      user_id: userId,
      title: rec.title,
      description: rec.description,
      priority: rec.priority,
      due_date: rec.due_date,
      status: 'approved',
      step_order: (failedTask?.step_order || 1) + i + 1,
    });
    if (createRes.output?.ok && createRes.output.data) {
      createdRecoveryTasks.push(createRes.output.data);
    }
  }

  await supabase.from('goals').update({ status: 'replanned' }).eq('id', goal.id);

  await recordLog({
    goalId: goal.id,
    taskId: failedTask?.id || null,
    stepPhase: 'replanning',
    thinkingSummary: replan.thinking_summary,
    toolResult: {
      toolName: 'gemini_ai_replanner',
      input: { goal_id: goal.id, failed_task_id: failedTaskId || null, failureReason },
      output: { ok: true, recovery_strategy: replan.recovery_strategy, added_tasks: createdRecoveryTasks.length },
      status: 'replanned',
      execution_time: Math.max(1, Date.now() - replanStart),
      is_simulated: false,
    },
    overrideStatus: 'replanned',
  });

  const { data: tasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('goal_id', goal.id)
    .order('step_order', { ascending: true });

  return {
    goal: { ...goal, status: 'replanned' },
    recovery_strategy: replan.recovery_strategy,
    thinking_summary: replan.thinking_summary,
    added_tasks: createdRecoveryTasks,
    tasks: tasks || [],
  };
}

