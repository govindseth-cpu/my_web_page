import { registerSchema, loginSchema } from '../validators/authValidator.js';
import { registerUser, loginUser, getUserProfile } from '../services/authService.js';

export async function register(req, res) {
  const validated = registerSchema.parse(req.body);
  const result = await registerUser(validated);
  res.status(201).json({
    success: true,
    data: result,
  });
}

export async function login(req, res) {
  const validated = loginSchema.parse(req.body);
  const result = await loginUser(validated);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function me(req, res) {
  const user = await getUserProfile(req.user.id);
  res.status(200).json({
    success: true,
    data: { user },
  });
}

