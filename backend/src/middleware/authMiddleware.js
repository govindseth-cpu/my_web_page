import { verifyToken } from '../utils/jwt.js';
import { AuthError } from '../utils/errors.js';

export function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AuthError('Missing or malformed Authorization header'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AuthError('Access token is required'));
  }

  try {
    const decoded = verifyToken(token);
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      name: decoded.name,
    };
    return next();
  } catch (err) {
    return next(new AuthError('Invalid or expired authentication token'));
  }
}

