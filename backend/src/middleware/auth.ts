import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import config from '../config';
import { ApiResponse } from '../utils/response';

const prisma = new PrismaClient();

export interface AuthRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    email: string;
    name: string;
  };
}

export const protect = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let token: string | undefined;

    if (req.headers.authorization?.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      res.status(401).json(
        ApiResponse.error('Not authorized to access this route', 401)
      );
      return;
    }

    try {
      const decoded = jwt.verify(token, config.jwt.secret) as { userId: string };
      req.userId = decoded.userId;

      // Fetch user from database
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, email: true, name: true },
      });

      if (!user) {
        res.status(401).json(
          ApiResponse.error('User not found', 401)
        );
        return;
      }

      req.user = user;
      next();
    } catch (error) {
      res.status(401).json(
        ApiResponse.error('Invalid or expired token', 401)
      );
      return;
    }
  } catch (error) {
    res.status(500).json(
      ApiResponse.error('Authentication error', 500)
    );
    return;
  }
};
