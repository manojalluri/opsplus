import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/httpError.js';

export async function requireAuth(req, _res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please sign in to continue');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again');
  }

  // Load the user on each request so deleted accounts lose access at once.
  const user = await User.findById(payload.sub);
  if (!user) throw new HttpError(401, 'This account no longer exists');

  req.user = user;
  next();
}

export const requireRole = (role) => (req, _res, next) => {
  if (req.user.role !== role) throw new HttpError(403, `Only an ${role} can do this`);
  next();
};
