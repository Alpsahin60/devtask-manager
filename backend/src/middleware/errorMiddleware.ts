import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { isProduction } from '../config/security';

const { MongoServerError } = mongoose.mongo;

/**
 * Custom application error — attach an HTTP status code to any thrown error.
 * Usage: throw new AppError('Not found', 404)
 */
export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Global error handling middleware — must have 4 parameters so Express
 * recognizes it as an error handler (the unused `_req` is required).
 */
export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // Zod validation errors → 422 Unprocessable Entity
  if (err instanceof ZodError) {
    res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: err.issues.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      })),
    });
    return;
  }

  // MongoDB duplicate key error (e.g. duplicate email on register)
  if (err instanceof MongoServerError && err.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'field';
    res.status(409).json({
      success: false,
      message: `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`,
    });
    return;
  }

  // Malformed ids or filter values → client error, not a server fault
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ success: false, message: 'Invalid identifier or value' });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    });
    return;
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    res.status(401).json({ success: false, message: 'Invalid token' });
    return;
  }

  if (err.name === 'TokenExpiredError') {
    res.status(401).json({ success: false, message: 'Token expired' });
    return;
  }

  // Our own AppError — use its status code
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
    return;
  }

  // Errors raised by Express itself: broken JSON, body too large, bad URL
  const status = (err as Error & { status?: unknown }).status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ success: false, message: 'Invalid request' });
    return;
  }

  // Never log the whole object: body parser errors carry the raw request body,
  // which can contain passwords.
  console.error('Unhandled error:', err.stack ?? `${err.name}: ${err.message}`);
  res.status(500).json({
    success: false,
    message:
      isProduction() ? 'Internal server error' : err.message,
  });
};
