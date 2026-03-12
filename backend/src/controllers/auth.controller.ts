import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { ApiResponse } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export class AuthController {
  static async register(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await AuthService.register(req.body);
      
      res.status(201).json(
        ApiResponse.success(
          result,
          'User registered successfully',
          201
        )
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json(ApiResponse.error(error.message, 400));
      } else {
        next(error);
      }
    }
  }

  static async login(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await AuthService.login(req.body);
      
      res.status(200).json(
        ApiResponse.success(
          result,
          'Login successful',
          200
        )
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(401).json(ApiResponse.error(error.message, 401));
      } else {
        next(error);
      }
    }
  }

  static async getProfile(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const user = await AuthService.getUserById(req.userId);
      
      res.status(200).json(
        ApiResponse.success(user, 'Profile fetched successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(404).json(ApiResponse.error(error.message, 404));
      } else {
        next(error);
      }
    }
  }

  static async updateProfile(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const user = await AuthService.updateProfile(req.userId, req.body);
      
      res.status(200).json(
        ApiResponse.success(user, 'Profile updated successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json(ApiResponse.error(error.message, 400));
      } else {
        next(error);
      }
    }
  }

  static async changePassword(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        res.status(400).json(ApiResponse.error('Current and new password are required', 400));
        return;
      }

      if (newPassword.length < 6) {
        res.status(400).json(ApiResponse.error('Password must be at least 6 characters', 400));
        return;
      }

      const result = await AuthService.changePassword(req.userId, currentPassword, newPassword);
      
      res.status(200).json(
        ApiResponse.success(result, 'Password changed successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json(ApiResponse.error(error.message, 400));
      } else {
        next(error);
      }
    }
  }

  static async deleteAccount(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const result = await AuthService.deleteAccount(req.userId);
      
      res.status(200).json(
        ApiResponse.success(result, 'Account deleted successfully', 200)
      );
    } catch (error) {
      if (error instanceof Error) {
        res.status(500).json(ApiResponse.error(error.message, 500));
      } else {
        next(error);
      }
    }
  }
}
