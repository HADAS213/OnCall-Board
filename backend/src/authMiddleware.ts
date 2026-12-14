import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config';
import { HttpError } from './error';

export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new HttpError(401, 'Missing or malformed Authorization header');
  }

  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret);
    res.locals.user = payload;
    next();
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
};