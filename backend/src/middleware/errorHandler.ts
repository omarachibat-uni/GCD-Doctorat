import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  statusCode: number;
  code?: string;

  constructor(message: string, statusCode = 400, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      champ: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json({
      error: details[0]?.message || 'Données invalides.',
      details,
    });
    return;
  }

  console.error('[GCD Backend Error]', err);
  res.status(500).json({
    error: 'Une erreur interne du serveur est survenue. Veuillez réessayer.',
  });
}
