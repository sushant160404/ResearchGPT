import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config';
import { User } from '../models';
import { requireAuth } from '../middleware/auth';
import { HttpError, h, ok, uid } from '../utils';

const r = Router();
const cookie = { httpOnly: true, sameSite: 'lax' as const, secure: config.prod, maxAge: 7 * 864e5 };
const sign = (id: string) => jwt.sign({ sub: id }, config.jwtSecret, { expiresIn: '7d' });

r.post('/register', h(async (req, res) => {
  const b = z.object({ name: z.string().min(1).max(80), email: z.string().email(), password: z.string().min(8).max(100) }).parse(req.body);
  if (await User.findOne({ email: b.email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists');
  const u = await User.create({ name: b.name, email: b.email, passwordHash: await bcrypt.hash(b.password, 12) });
  res.cookie('token', sign(String(u._id)), cookie);
  ok(res, { id: u._id, name: u.name, email: u.email }, 201);
}));

r.post('/login', h(async (req, res) => {
  const b = z.object({ email: z.string().email(), password: z.string() }).parse(req.body);
  const u = await User.findOne({ email: b.email.toLowerCase() });
  if (!u || !(await bcrypt.compare(b.password, u.passwordHash || ''))) throw new HttpError(401, 'Email or password is incorrect');
  res.cookie('token', sign(String(u._id)), cookie);
  ok(res, { id: u._id, name: u.name, email: u.email });
}));

r.post('/logout', (_req, res) => { res.clearCookie('token'); ok(res, {}); });

r.get('/me', requireAuth, h(async (req, res) => {
  const u = await User.findById(uid(req)).select('name email');
  if (!u) throw new HttpError(401, 'Please sign in');
  ok(res, u);
}));
export default r;
