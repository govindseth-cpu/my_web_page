import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, getServiceStatus } from './config/env.js';
import { getSupabaseClient } from './config/supabase.js';
import { getGeminiClient, getGeminiModelName } from './config/gemini.js';
import { ServiceConfigError } from './utils/errors.js';
import authRoutes from './routes/authRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import { errorMiddleware, notFoundMiddleware } from './middleware/errorMiddleware.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.frontendUrl ? [env.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'] : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (req, res) => {
    const services = getServiceStatus();
    res.status(200).json({
      success: true,
      status: 'ok',
      service: 'TaskPilot AI Backend',
      environment: env.nodeEnv,
      timestamp: new Date().toISOString(),
      services,
    });
  });

  app.get('/api/test/supabase', async (req, res, next) => {
    const startedAt = Date.now();
    try {
      const supabase = getSupabaseClient();
      const { count, error } = await supabase
        .from('goals')
        .select('id', { count: 'exact', head: true });

      if (error) {
        return res.status(502).json({
          success: false,
          connected: false,
          table: 'goals',
          message: 'Supabase read-only query failed',
          error: error.message,
          code: error.code || undefined,
          latencyMs: Math.max(1, Date.now() - startedAt),
        });
      }

      return res.status(200).json({
        success: true,
        connected: true,
        table: 'goals',
        rowCount: count ?? 0,
        latencyMs: Math.max(1, Date.now() - startedAt),
        timestamp: new Date().toISOString(),
        message: 'Supabase connection verified with read-only query on goals table.',
      });
    } catch (err) {
      if (err instanceof ServiceConfigError) {
        return next(err);
      }
      return res.status(502).json({
        success: false,
        connected: false,
        table: 'goals',
        message: 'Failed to reach Supabase',
        error: err.message,
        latencyMs: Math.max(1, Date.now() - startedAt),
      });
    }
  });

  app.get('/api/test/gemini', async (req, res, next) => {
    const startedAt = Date.now();
    const prompt = 'Explain what an AI task planner does in two sentences.';
    const model = getGeminiModelName();

    try {
      const ai = getGeminiClient();
      const result = await ai.models.generateContent({
        model,
        contents: prompt,
      });

      const text = (result?.text || '').trim();
      if (!text) {
        return res.status(502).json({
          success: false,
          connected: false,
          model,
          message: 'Gemini returned an empty response.',
          latencyMs: Math.max(1, Date.now() - startedAt),
        });
      }

      return res.status(200).json({
        success: true,
        connected: true,
        model,
        prompt,
        response: text,
        latencyMs: Math.max(1, Date.now() - startedAt),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      if (err instanceof ServiceConfigError) {
        return next(err);
      }

      const rawMessage = typeof err?.message === 'string' ? err.message : 'Gemini request failed';
      const safeError = env.geminiApiKey
        ? rawMessage.split(env.geminiApiKey).join('[REDACTED]')
        : rawMessage;

      return res.status(502).json({
        success: false,
        connected: false,
        model,
        message: 'Gemini API request failed',
        error: safeError,
        latencyMs: Math.max(1, Date.now() - startedAt),
      });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/agent', agentRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/history', historyRoutes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}

