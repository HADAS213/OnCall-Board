import express, { NextFunction, Request, Response } from 'express';
import { pool } from './db/pool';
import cors from 'cors';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { shiftsRouter } from './shiftRouter';
import { HttpError } from './error';
import { authRouter } from './authRouter';
import { requireAuth } from './authMiddleware';

export const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch {
    res.status(503).json({ status: 'error', database: 'down' });
  }
});

app.use('/auth', authRouter);
app.use('/shifts', requireAuth, shiftsRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err?.code === '23505') {
    const message = err.constraint === 'team_members_email_unique_idx'
      ? 'Email already belongs to another employee'
      : 'Employee ID already exists';
    return res.status(409).json({ error: message });
  }
  if (err?.code === '23P01') {
  return res.status(409).json({ error: 'This person already has an overlapping shift' });
}
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});
//