import jwt from 'jsonwebtoken';
import { RequestHandler } from 'express';
import { config } from '../config';
import { HttpError } from '../utils';

export const requireAuth: RequestHandler = (req, _res, next) => {
  try {
    const token = req.cookies?.token;
    if (!token) throw new Error('no token');
    req.userId = (jwt.verify(token, config.jwtSecret) as { sub: string }).sub;
    next();
  } catch { next(new HttpError(401, 'Please sign in')); }
};
