import { dateToolInputSchema, dateToolOutputSchema } from '../validators/toolValidator.js';

function parseUtcDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatUtcDate(date) {
  return date.toISOString().slice(0, 10);
}

function todayIsoUtc() {
  return new Date().toISOString().slice(0, 10);
}

const PRIORITY_WEIGHT = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * TOOL 2: Date and Calendar Calculator
 * Performs real calendar math, deadline checks, and priority-aware schedule generation.
 * All inputs and outputs are strictly validated with Zod.
 */
export async function executeDateCalculatorTool(rawInput) {
  const startedAt = Date.now();
  try {
    const input = dateToolInputSchema.parse(rawInput);
    let result;
    let summary;

    switch (input.action) {
      case 'calculate_deadline': {
        const start = parseUtcDate(input.start_date);
        const target = new Date(start.getTime() + input.offset_days * 86400000);
        const deadline = formatUtcDate(target);
        const dayOfWeek = target.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
        result = {
          start_date: input.start_date,
          offset_days: input.offset_days,
          deadline,
          day_of_week: dayOfWeek,
        };
        summary = `Calculated deadline ${deadline} (${dayOfWeek}), ${input.offset_days} day(s) after ${input.start_date}.`;
        break;
      }

      case 'days_between_dates': {
        const from = parseUtcDate(input.from_date);
        const to = parseUtcDate(input.to_date);
        const diffDays = Math.round((to.getTime() - from.getTime()) / 86400000);
        result = {
          from_date: input.from_date,
          to_date: input.to_date,
          days_between: diffDays,
          is_past_due: diffDays < 0,
        };
        summary = `${Math.abs(diffDays)} day(s) between ${input.from_date} and ${input.to_date}${diffDays < 0 ? ' (overdue)' : ''}.`;
        break;
      }

      case 'check_approaching_deadlines': {
        const refStr = input.reference_date || todayIsoUtc();
        const refDate = parseUtcDate(refStr);
        const evaluated = input.tasks.map((task) => {
          const due = parseUtcDate(task.due_date);
          const daysRemaining = Math.round((due.getTime() - refDate.getTime()) / 86400000);
          let urgency = 'on_track';
          if (daysRemaining < 0) urgency = 'overdue';
          else if (daysRemaining === 0) urgency = 'due_today';
          else if (daysRemaining <= input.warning_threshold_days) urgency = 'approaching';

          return {
            id: task.id || null,
            title: task.title,
            due_date: task.due_date,
            days_remaining: daysRemaining,
            urgency,
          };
        });

        const urgentCount = evaluated.filter((t) => t.urgency !== 'on_track').length;
        result = {
          reference_date: refStr,
          warning_threshold_days: input.warning_threshold_days,
          urgent_count: urgentCount,
          evaluations: evaluated,
        };
        summary = `Checked ${evaluated.length} task(s) as of ${refStr}: ${urgentCount} approaching or overdue.`;
        break;
      }

      case 'suggest_task_schedule': {
        const start = parseUtcDate(input.start_date);
        const sortedTasks = [...input.tasks].sort((a, b) => {
          const orderDiff = (a.step_order ?? 999) - (b.step_order ?? 999);
          if (orderDiff !== 0) return orderDiff;
          return (PRIORITY_WEIGHT[b.priority] || 2) - (PRIORITY_WEIGHT[a.priority] || 2);
        });

        const totalTasks = sortedTasks.length;
        const schedule = sortedTasks.map((task, idx) => {
          const ratio = totalTasks === 1 ? 0 : idx / (totalTasks - 1);
          const dayOffset = Math.min(
            input.total_days - 1,
            Math.round(ratio * Math.max(0, input.total_days - 1))
          );
          const scheduledDate = new Date(start.getTime() + dayOffset * 86400000);
          return {
            step_order: task.step_order ?? idx + 1,
            title: task.title,
            priority: task.priority,
            day_number: dayOffset + 1,
            suggested_due_date: formatUtcDate(scheduledDate),
          };
        });

        result = {
          start_date: input.start_date,
          total_days: input.total_days,
          schedule,
        };
        summary = `Generated ${input.total_days}-day schedule across ${schedule.length} task(s) starting ${input.start_date}.`;
        break;
      }
    }

    const output = dateToolOutputSchema.parse({
      ok: true,
      action: input.action,
      result,
      summary,
    });

    return {
      toolName: 'date_calendar_calculator',
      input,
      output,
      status: 'success',
      execution_time: Math.max(1, Date.now() - startedAt),
      is_simulated: false,
    };
  } catch (error) {
    return {
      toolName: 'date_calendar_calculator',
      input: rawInput,
      output: {
        ok: false,
        error: error.message,
      },
      status: 'failed',
      execution_time: Math.max(1, Date.now() - startedAt),
      is_simulated: false,
    };
  }
}

export const dateCalculatorToolDeclaration = {
  name: 'date_calendar_calculator',
  description:
    'Calculates real calendar deadlines, days between dates, approaching deadline warnings, and priority-aware multi-day task schedules.',
  parameters: {
    type: 'OBJECT',
    properties: {
      action: {
        type: 'STRING',
        enum: [
          'calculate_deadline',
          'days_between_dates',
          'check_approaching_deadlines',
          'suggest_task_schedule',
        ],
        description: 'The date calculation operation to execute.',
      },
      start_date: {
        type: 'STRING',
        description: 'Start date in YYYY-MM-DD format.',
      },
      offset_days: {
        type: 'INTEGER',
        description: 'Number of days to add for calculate_deadline.',
      },
      from_date: {
        type: 'STRING',
        description: 'Starting date in YYYY-MM-DD format for days_between_dates.',
      },
      to_date: {
        type: 'STRING',
        description: 'Target date in YYYY-MM-DD format for days_between_dates.',
      },
      reference_date: {
        type: 'STRING',
        description: 'Optional reference YYYY-MM-DD date for check_approaching_deadlines.',
      },
      warning_threshold_days: {
        type: 'INTEGER',
        description: 'Threshold in days for approaching deadline warnings.',
      },
      total_days: {
        type: 'INTEGER',
        description: 'Total duration in days for suggest_task_schedule.',
      },
      tasks: {
        type: 'ARRAY',
        description: 'Array of tasks with title, due_date, or priority.',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' },
            title: { type: 'STRING' },
            due_date: { type: 'STRING' },
            priority: { type: 'STRING' },
            step_order: { type: 'INTEGER' },
          },
        },
      },
    },
    required: ['action'],
  },
};

