import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { userPreferencesService } from '../services/userPreferences.service';
import { notificationService } from '../services/notification.service';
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
          'OTP sent to email. Verify to complete registration.',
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

  static async verifyRegistration(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await AuthService.verifyRegistration(req.body);

      res.status(201).json(
        ApiResponse.success(
          result,
          'Registration verified successfully',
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

  static async requestForgotPasswordOtp(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await AuthService.requestForgotPasswordOtp(req.body);

      res.status(200).json(
        ApiResponse.success(
          result,
          'If the email exists, an OTP has been sent.',
          200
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

  static async verifyForgotPasswordOtp(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await AuthService.verifyForgotPasswordOtp(req.body);

      res.status(200).json(
        ApiResponse.success(
          result,
          'Password reset successful',
          200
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

  static async googleLogin(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { idToken } = req.body;
      const result = await AuthService.googleLogin(idToken);
      
      res.status(200).json(
        ApiResponse.success(
          result,
          'Google login successful',
          200
        )
      );
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'GOOGLE_AUTH_NOT_CONFIGURED') {
          res.status(500).json(ApiResponse.error('Google sign-in is not configured on the server.', 500));
          return;
        }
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

  static async getNotificationPreferences(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const preferences = await userPreferencesService.getNotificationPreferences(req.userId);

      res.status(200).json(
        ApiResponse.success(preferences, 'Notification preferences fetched successfully', 200)
      );
    } catch (error) {
      next(error);
    }
  }

  static async updateNotificationPreferences(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const preferences = await userPreferencesService.updateNotificationPreferences(req.userId, req.body);

      res.status(200).json(
        ApiResponse.success(preferences, 'Notification preferences updated successfully', 200)
      );
    } catch (error) {
      next(error);
    }
  }

  static async getNotifications(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
      const notifications = await notificationService.getNotificationsForUser(req.userId, limit);

      res.status(200).json(
        ApiResponse.success(notifications, 'Notifications fetched successfully', 200)
      );
    } catch (error) {
      next(error);
    }
  }

  static async getUnreadNotifications(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const notifications = await notificationService.getUnreadNotificationsForUser(req.userId);
      const unreadCount = await notificationService.getUnreadCount(req.userId);

      res.status(200).json(
        ApiResponse.success(
          { notifications, unreadCount },
          'Unread notifications fetched successfully',
          200
        )
      );
    } catch (error) {
      next(error);
    }
  }

  static async markNotificationAsRead(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { notificationId } = req.params;
      const notification = await notificationService.markAsRead(notificationId);

      res.status(200).json(
        ApiResponse.success(notification, 'Notification marked as read', 200)
      );
    } catch (error) {
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json(ApiResponse.error('Notification not found', 404));
      } else {
        next(error);
      }
    }
  }

  static async markAllNotificationsAsRead(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const result = await notificationService.markAllAsRead(req.userId);

      res.status(200).json(
        ApiResponse.success(result, 'All notifications marked as read', 200)
      );
    } catch (error) {
      next(error);
    }
  }

  static async deleteNotification(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const { notificationId } = req.params;
      await notificationService.deleteNotification(notificationId);

      res.status(200).json(
        ApiResponse.success({ success: true }, 'Notification deleted', 200)
      );
    } catch (error) {
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json(ApiResponse.error('Notification not found', 404));
      } else {
        next(error);
      }
    }
  }

  static async getUnreadCount(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.userId) {
        res.status(401).json(ApiResponse.error('Unauthorized', 401));
        return;
      }

      const count = await notificationService.getUnreadCount(req.userId);

      res.status(200).json(
        ApiResponse.success({ count }, 'Unread count fetched successfully', 200)
      );
    } catch (error) {
      next(error);
    }
  }
}
