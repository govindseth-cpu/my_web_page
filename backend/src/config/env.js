import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const placeholderPattern = /^your_|change_me/i;

function cleanEnv(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || placeholderPattern.test(trimmed)) return '';
  return trimmed;
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'taskpilot_dev_fallback_secret_set_in_env',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: cleanEnv(process.env.GEMINI_API_KEY),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  supabaseUrl: cleanEnv(process.env.SUPABASE_URL),
  supabaseServiceRoleKey: cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY),
  supabaseAnonKey: cleanEnv(process.env.SUPABASE_ANON_KEY),
};

export function isSupabaseConfigured() {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseUrl.startsWith('http') &&
      (env.supabaseServiceRoleKey || env.supabaseAnonKey)
  );
}

export function isGeminiConfigured() {
  return Boolean(env.geminiApiKey);
}

export function getServiceStatus() {
  const missing = [];
  if (!isSupabaseConfigured()) {
    missing.push('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (in backend/.env)');
  }
  if (!isGeminiConfigured()) {
    missing.push('GEMINI_API_KEY (in backend/.env)');
  }
  return {
    supabase: isSupabaseConfigured(),
    gemini: isGeminiConfigured(),
    missing,
  };
}

