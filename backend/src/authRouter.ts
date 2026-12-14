import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { usersRepo } from './userRepo';
import { config } from './config';
import { HttpError } from './error';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200),
});

// הגבלת ניסיונות התחברות נגד ניחוש סיסמאות
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts, try again later' },
});

authRouter.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await usersRepo.findByEmail(email);
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
  // אותה הודעה גם לאימייל לא קיים וגם לסיסמה שגויה,
  // כדי לא לחשוף אילו אימיילים רשומים
  if (!user || !valid) throw new HttpError(401, 'Invalid email or password');

  const token = jwt.sign({ sub: String(user.id), email: user.email }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });

  res.json({ token, user: { id: user.id, email: user.email } });
});