import { createClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from './env.js';
import { ServiceConfigError } from '../utils/errors.js';

let supabaseInstance = null;

/**
 * Returns the configured Supabase client.
 * Uses SUPABASE_SERVICE_ROLE_KEY on the backend so RLS stays enabled for public anon clients.
 */
export function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    throw new ServiceConfigError(
      'Supabase is not configured. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env and run database/schema.sql in Supabase.',
      ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
    );
  }

  if (!supabaseInstance) {
    const key = env.supabaseServiceRoleKey || env.supabaseAnonKey;
    supabaseInstance = createClient(env.supabaseUrl, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  return supabaseInstance;
}

