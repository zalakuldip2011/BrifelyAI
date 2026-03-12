import { Request, Response, NextFunction } from 'express';
import logger from '../config/logger';
import { ApiResponse } from '../utils/response';
import { ApiError, ValidationError } from '../utils/errors';

// Prisma error codes mapping
const PRISMA_ERROR_CODES: Record<string, { status: number; message: string }> = {
  P2002: { status: 409, message: 'A record with this value already exists' },
  P2003: { status: 400, message: 'Referenced record does not exist' },
  P2025: { status: 404, message: 'Record not found' },
  P2014: { status: 400, message: 'Required relation violation' },
  P2016: { status: 400, message: 'Query interpretation error' },
  P2021: { status: 500, message: 'Table does not exist in database' },
  P2022: { status: 500, message: 'Column does not exist in database' },
  P2024: { status: 503, message: 'Database connection timeout' },
  P2028: { status: 500, message: 'Transaction error' },
};

export const errorHandler = (
  err: Error | ApiError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // Log error with request context
  logger.error(`Error: ${err.message}`, { 
    stack: err.stack,
    method: req.method,
    path: req.path,
    userId: (req as any).userId || 'anonymous',
    errorName: err.name,
  });

  // Handle custom API errors
  if (err instanceof ValidationError) {
    res.status(err.statusCode).json(
      ApiResponse.error(err.message, err.statusCode, err.errors)
    );
    return;
  }

  if (err instanceof ApiError) {
    res.status(err.statusCode).json(
      ApiResponse.error(err.message, err.statusCode)
    );
    return;
  }

  // Handle Prisma errors with specific codes
  if (err.name === 'PrismaClientKnownRequestError') {
    const prismaError = err as any;
    const errorInfo = PRISMA_ERROR_CODES[prismaError.code] || {
      status: 400,
      message: 'Database operation failed',
    };

    logger.warn(`Prisma error: ${prismaError.code}`, {
      code: prismaError.code,
      meta: prismaError.meta,
    });

    res.status(errorInfo.status).json(
      ApiResponse.error(errorInfo.message, errorInfo.status)
    );
    return;
  }

  // Handle Prisma validation errors
  if (err.name === 'PrismaClientValidationError') {
    res.status(400).json(
      ApiResponse.error('Invalid data provided', 400)
    );
    return;
  }

  // Handle database connection errors
  if (err.name === 'PrismaClientInitializationError') {
    logger.error('Database connection failed', { error: err.message });
    res.status(503).json(
      ApiResponse.error('Service temporarily unavailable', 503)
    );
    return;
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    res.status(401).json(
      ApiResponse.error('Invalid token', 401)
    );
    return;
  }

  if (err.name === 'TokenExpiredError') {
    res.status(401).json(
      ApiResponse.error('Token has expired', 401)
    );
    return;
  }

  // Handle validation errors
  if (err.name === 'ValidationError') {
    res.status(400).json(
      ApiResponse.error(err.message, 400)
    );
    return;
  }

  // Handle Zod validation errors
  if (err.name === 'ZodError') {
    const zodError = err as any;
    const issues = zodError.issues?.map((issue: any) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    
    res.status(400).json(
      ApiResponse.error('Validation failed', 400, { issues })
    );
    return;
  }

  // Handle OpenAI/AI service errors
  if (err.message?.includes('OpenAI') || err.message?.includes('API')) {
    logger.error('AI service error', { error: err.message });
    res.status(503).json(
      ApiResponse.error('AI service temporarily unavailable', 503)
    );
    return;
  }

  // Handle syntax errors (malformed JSON, etc.)
  if (err instanceof SyntaxError) {
    res.status(400).json(
      ApiResponse.error('Malformed request body', 400)
    );
    return;
  }

  // Default error response
  res.status(500).json(
    ApiResponse.error(
      process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message,
      500
    )
  );
};
