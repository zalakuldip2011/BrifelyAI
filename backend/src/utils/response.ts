import { Response } from 'express';

type ErrorDetails = Record<string, unknown> | Array<{ field: string; message: string }>;

export class ApiResponse {
  static success<T>(data: T, message = 'Success', statusCode = 200) {
    return {
      success: true,
      message,
      data,
      statusCode,
    };
  }

  static error(message: string, statusCode = 500, errors?: ErrorDetails) {
    return {
      success: false,
      message,
      statusCode,
      ...(errors ? { errors } : {}),
    };
  }
}

export const successResponse = <T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200
) => {
  return res.status(statusCode).json(ApiResponse.success(data, message, statusCode));
};

export const errorResponse = (
  res: Response,
  message: string,
  statusCode = 500,
  errors?: ErrorDetails
) => {
  return res.status(statusCode).json(ApiResponse.error(message, statusCode, errors));
};
