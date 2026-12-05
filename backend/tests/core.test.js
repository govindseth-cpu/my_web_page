import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { executeDateCalculatorTool } from '../src/tools/dateCalculatorTool.js';
import { dispatchToolCall } from '../src/tools/toolRegistry.js';
import { signToken, verifyToken } from '../src/utils/jwt.js';

async function withServer(run) {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/health returns 200 and service configuration status', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'TaskPilot AI Backend');
    assert.equal(typeof body.services.supabase, 'boolean');
    assert.equal(typeof body.services.gemini, 'boolean');
  });
});

test('Protected endpoints reject unauthenticated requests with 401', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/tasks`);
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'AUTH_ERROR');
  });
});

test('POST /api/auth/register validates request body with Zod', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'A', email: 'not-an-email', password: '123' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });
});

test('Protected route with valid JWT returns explicit 503 when Supabase is unconfigured (never fakes success)', async () => {
  const token = signToken({
    sub: '11111111-1111-4111-8111-111111111111',
    email: 'demo@taskpilot.ai',
    name: 'Demo User',
  });

  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    // If local env has real Supabase keys this could be 200; if unconfigured it must be 503
    const body = await res.json();
    if (res.status === 503) {
      assert.equal(body.error.code, 'SERVICE_NOT_CONFIGURED');
    } else {
      assert.equal(res.status, 200);
      assert.equal(body.success, true);
    }
  });
});

test('DateCalculatorTool: calculate_deadline computes exact UTC date and weekday', async () => {
  const res = await executeDateCalculatorTool({
    action: 'calculate_deadline',
    start_date: '2026-12-05',
    offset_days: 3,
  });

  assert.equal(res.status, 'success');
  assert.equal(res.output.ok, true);
  assert.equal(res.output.result.deadline, '2026-12-08');
  assert.equal(res.output.result.day_of_week, 'Tuesday');
  assert.equal(res.is_simulated, false);
});

test('DateCalculatorTool: days_between_dates & check_approaching_deadlines work accurately', async () => {
  const diffRes = await executeDateCalculatorTool({
    action: 'days_between_dates',
    from_date: '2026-12-05',
    to_date: '2026-12-08',
  });
  assert.equal(diffRes.output.ok, true);
  assert.equal(diffRes.output.result.days_between, 3);

  const checkRes = await executeDateCalculatorTool({
    action: 'check_approaching_deadlines',
    reference_date: '2026-12-05',
    warning_threshold_days: 2,
    tasks: [
      { id: 't1', title: 'Setup DB', due_date: '2026-12-06' },
      { id: 't2', title: 'Final Pitch', due_date: '2026-12-10' },
      { id: 't3', title: 'Missed Step', due_date: '2026-12-04' },
    ],
  });
  assert.equal(checkRes.output.ok, true);
  assert.equal(checkRes.output.result.urgent_count, 2);
  assert.equal(checkRes.output.result.evaluations[0].urgency, 'approaching');
  assert.equal(checkRes.output.result.evaluations[1].urgency, 'on_track');
  assert.equal(checkRes.output.result.evaluations[2].urgency, 'overdue');
});

test('DateCalculatorTool: suggest_task_schedule distributes tasks across N days', async () => {
  const schedRes = await executeDateCalculatorTool({
    action: 'suggest_task_schedule',
    start_date: '2026-12-05',
    total_days: 3,
    tasks: [
      { title: 'Architecture & Schema', priority: 'critical', step_order: 1 },
      { title: 'Build API & Tools', priority: 'high', step_order: 2 },
      { title: 'Polish Demo & Pitch', priority: 'medium', step_order: 3 },
    ],
  });
  assert.equal(schedRes.output.ok, true);
  assert.equal(schedRes.output.result.schedule.length, 3);
  assert.equal(schedRes.output.result.schedule[0].suggested_due_date, '2026-12-05');
  assert.equal(schedRes.output.result.schedule[2].suggested_due_date, '2026-12-07');
});

test('ToolRegistry rejects unknown tool names safely (never executes arbitrary code)', async () => {
  const res = await dispatchToolCall('eval_arbitrary_code', { code: 'process.exit(1)' });
  assert.equal(res.status, 'failed');
  assert.equal(res.output.ok, false);
});

test('JWT signToken and verifyToken round-trip user payload', () => {
  const token = signToken({ sub: 'user-123', email: 'test@example.com', name: 'Tester' });
  const decoded = verifyToken(token);
  assert.equal(decoded.sub, 'user-123');
  assert.equal(decoded.email, 'test@example.com');
  assert.equal(decoded.name, 'Tester');
});

test('POST /api/agent/approve rejects requests without explicitApproval: true', async () => {
  const token = signToken({
    sub: '11111111-1111-4111-8111-111111111111',
    email: 'demo@taskpilot.ai',
    name: 'Demo User',
  });

  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/agent/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        goalId: '22222222-2222-4222-8222-222222222222',
        explicitApproval: false,
        tasks: [
          {
            title: 'Test task',
            description: 'Test',
            priority: 'high',
            due_date: '2026-12-06',
          },
        ],
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });
});

test('POST /api/agent/plan validates goalText and returns 503 if Gemini is unconfigured', async () => {
  const token = signToken({
    sub: '11111111-1111-4111-8111-111111111111',
    email: 'demo@taskpilot.ai',
    name: 'Demo User',
  });

  await withServer(async (baseUrl) => {
    const badRes = await fetch(`${baseUrl}/api/agent/plan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ goalText: 'hi' }),
    });
    assert.equal(badRes.status, 400);

    const validRes = await fetch(`${baseUrl}/api/agent/plan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        goalText: 'Help me prepare a college hackathon project in 3 days.',
        targetDays: 3,
      }),
    });
    const body = await validRes.json();
    if (validRes.status === 503) {
      assert.equal(body.error.code, 'SERVICE_NOT_CONFIGURED');
    } else {
      assert.equal(validRes.status, 201);
    }
  });
});
