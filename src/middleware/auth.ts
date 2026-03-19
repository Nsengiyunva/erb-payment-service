// Equivalent of DRF JWTAuthentication + IsAuthenticated
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';

export interface AuthenticatedRequest extends Request {
  user?: { username: string; userId: number };
}

export function jwtAuthMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Authentication credentials were not provided.' });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as {
      username: string;
      userId: number;
    };
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ detail: 'Token is invalid or expired.' });
  }
}
