import express, { ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { ZodError } from 'zod';
import multer from 'multer';
import { config } from './config';
import { requireAuth } from './middleware/auth';
import { HttpError } from './utils';
import auth from './routes/auth';
import workspaces from './routes/workspaces';
import papers from './routes/papers';
import chat from './routes/chat';

export const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.clientOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/api', rateLimit({ windowMs: 60_000, limit: 240 }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 50 }), auth);
app.get('/api/health', (_q, r) => { r.json({ success: true, data: { ok: true } }); });
app.use('/api/workspaces', requireAuth, workspaces);
app.use('/api/papers', requireAuth, papers);
app.use('/api', requireAuth, chat);

app.use(((err, _req, res, _next) => {
  let status = 500, msg = 'Something went wrong';
  if (err instanceof HttpError) { status = err.status; msg = err.message; }
  else if (err instanceof ZodError) { status = 400; msg = err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '); }
  else if (err instanceof multer.MulterError) { status = 400; msg = err.code === 'LIMIT_FILE_SIZE' ? `File exceeds ${config.maxUploadMb} MB` : err.message; }
  else if (err?.name === 'CastError') { status = 400; msg = 'Invalid id'; }
  else { console.error(err); if (!config.prod) msg = String(err.message || msg); }
  res.status(status).json({ success: false, error: msg });
}) as ErrorRequestHandler);
