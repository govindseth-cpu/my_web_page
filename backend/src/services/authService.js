import bcrypt from 'bcryptjs';
import { getSupabaseClient } from '../config/supabase.js';
import { AuthError, ValidationError } from '../utils/errors.js';
import { signToken } from '../utils/jwt.js';

const SALT_ROUNDS = 10;

export async function registerUser({ name, email, password }) {
  const supabase = getSupabaseClient();

  const { data: existing } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .maybeSingle();

  if (existing) {
    throw new ValidationError('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const { data: user, error } = await supabase
    .from('users')
    .insert({
      name,
      email,
      password_hash: passwordHash,
    })
    .select('id, name, email, created_at')
    .single();

  if (error) {
    throw new Error(`Failed to register user: ${error.message}`);
  }

  const token = signToken({
    sub: user.id,
    email: user.email,
    name: user.name,
  });

  return { user, token };
}

export async function loginUser({ email, password }) {
  const supabase = getSupabaseClient();

  const { data: user, error } = await supabase
    .from('users')
    .select('id, name, email, password_hash, created_at')
    .eq('email', email)
    .maybeSingle();

  if (error || !user) {
    throw new AuthError('Invalid email or password', 401);
  }

  const passwordValid = await bcrypt.compare(password, user.password_hash);
  if (!passwordValid) {
    throw new AuthError('Invalid email or password', 401);
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    created_at: user.created_at,
  };

  const token = signToken({
    sub: safeUser.id,
    email: safeUser.email,
    name: safeUser.name,
  });

  return { user: safeUser, token };
}

export async function getUserProfile(userId) {
  const supabase = getSupabaseClient();
  const { data: user, error } = await supabase
    .from('users')
    .select('id, name, email, created_at')
    .eq('id', userId)
    .single();

  if (error || !user) {
    throw new AuthError('User account not found', 401);
  }

  return user;
}

