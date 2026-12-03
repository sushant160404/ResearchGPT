import { NextFunction, Request, RequestHandler, Response } from 'express';
import { Types } from 'mongoose';
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
export const h = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { fn(req, res, next).catch(next); };
export const ok = (res: Response, data: unknown, status = 200) => res.status(status).json({ success: true, data });
export const isId = (v: unknown) => typeof v === 'string' && Types.ObjectId.isValid(v);
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const uid = (req: Request) => req.userId as string;
