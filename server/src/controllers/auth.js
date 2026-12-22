import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/httpError.js';

const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: '8h' });

export async function register(req, res) {
  const { name, email, password } = req.valid;

  if (await User.exists({ email })) throw new HttpError(409, 'That email is already in use');

  // The first account on a fresh install becomes the admin.
  const isFirstUser = (await User.estimatedDocumentCount()) === 0;

  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role: isFirstUser ? 'admin' : 'engineer',
  });

  res.status(201).json({ token: signToken(user), user });
}

export async function login(req, res) {
  const { email, password } = req.valid;
  const user = await User.findOne({ email }).select('+passwordHash');

  // Same message for both cases, so nobody can probe which emails exist.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Email or password is incorrect');
  }

  res.json({ token: signToken(user), user });
}

export function me(req, res) {
  res.json({ user: req.user });
}

export async function listUsers(_req, res) {
  const users = await User.find().select('name role').sort({ name: 1 });
  res.json({ users });
}

export async function updateUserRole(req, res) {
  const { role } = req.valid;
  const user = await User.findById(req.params.id).select('name role');
  if (!user) throw new HttpError(404, 'User not found');

  if (user.role === 'admin' && role === 'engineer') {
    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount <= 1) throw new HttpError(409, 'Cannot demote the last admin');
  }

  user.role = role;
  await user.save();
  res.json({ user: { _id: user._id, name: user.name, role: user.role } });
}
