/**
 * Async handler wrapper to catch errors in async route handlers
 */
import { Request, Response, NextFunction } from 'express';

export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Custom error class for API errors
 */
export class ApiError extends Error {
  statusCode: number;
  isOperational: boolean;
  code?: string;

  constructor(message: string, statusCode: number = 500, isOperational = true, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Validation error
 */
export class ValidationError extends ApiError {
  errors: Record<string, string>;

  constructor(errors: Record<string, string>) {
    super('Validation failed', 400);
    this.errors = errors;
  }
}

/**
 * Not found error
 */
export class NotFoundError extends ApiError {
  constructor(resource: string) {
    super(`${resource} not found`, 404);
  }
}

/**
 * Unauthorized error
 */
export class UnauthorizedError extends ApiError {
  constructor(message = 'Unauthorized') {
    super(message, 401);
  }
}

/**
 * Forbidden error
 */
export class ForbiddenError extends ApiError {
  constructor(message = 'Forbidden') {
    super(message, 403);
  }
}

/**
 * Conflict error (e.g., duplicate resource)
 */
export class ConflictError extends ApiError {
  constructor(message = 'Resource already exists') {
    super(message, 409, true, 'CONFLICT');
  }
}

/**
 * Rate limit exceeded error
 */
export class RateLimitError extends ApiError {
  retryAfter: number;

  constructor(retryAfter: number = 60) {
    super('Too many requests, please try again later', 429, true, 'RATE_LIMIT');
    this.retryAfter = retryAfter;
  }
}

/**
 * Service unavailable error (external service down)
 */
export class ServiceUnavailableError extends ApiError {
  serviceName: string;

  constructor(serviceName: string) {
    super(`${serviceName} is temporarily unavailable`, 503, true, 'SERVICE_UNAVAILABLE');
    this.serviceName = serviceName;
  }
}

/**
 * Bad request error
 */
export class BadRequestError extends ApiError {
  constructor(message = 'Bad request') {
    super(message, 400);
  }
}

/**
 * Internal server error
 */
export class InternalServerError extends ApiError {
  constructor(message = 'Internal server error') {
    super(message, 500, false);
  }
}
