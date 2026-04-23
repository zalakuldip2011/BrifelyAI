import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import { registerSchema, verifyRegistrationSchema, loginSchema, forgotPasswordRequestSchema, forgotPasswordVerifySchema, googleLoginSchema, updateNotificationPreferencesSchema } from '../validators/auth.validator';
import { authLimiter } from '../middleware/rateLimiter';
import { protect } from '../middleware/auth';

const router = Router();

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  AuthController.register
);

router.post(
  '/register/verify',
  authLimiter,
  validate(verifyRegistrationSchema),
  AuthController.verifyRegistration
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  AuthController.login
);

router.post(
  '/forgot-password/request',
  authLimiter,
  validate(forgotPasswordRequestSchema),
  AuthController.requestForgotPasswordOtp
);

router.post(
  '/forgot-password/verify',
  authLimiter,
  validate(forgotPasswordVerifySchema),
  AuthController.verifyForgotPasswordOtp
);

router.post(
  '/google',
  authLimiter,
  validate(googleLoginSchema),
  AuthController.googleLogin
);

router.get(
  '/profile',
  protect,
  AuthController.getProfile
);

router.put(
  '/profile',
  protect,
  AuthController.updateProfile
);

router.put(
  '/password',
  protect,
  AuthController.changePassword
);

router.get(
  '/preferences',
  protect,
  AuthController.getNotificationPreferences
);

router.put(
  '/preferences',
  protect,
  validate(updateNotificationPreferencesSchema),
  AuthController.updateNotificationPreferences
);

router.delete(
  '/account',
  protect,
  AuthController.deleteAccount
);

// Notification routes
router.get(
  '/notifications',
  protect,
  AuthController.getNotifications
);

router.get(
  '/notifications/unread',
  protect,
  AuthController.getUnreadNotifications
);

router.get(
  '/notifications/unread/count',
  protect,
  AuthController.getUnreadCount
);

router.patch(
  '/notifications/:notificationId/read',
  protect,
  AuthController.markNotificationAsRead
);

router.patch(
  '/notifications/read-all',
  protect,
  AuthController.markAllNotificationsAsRead
);

router.delete(
  '/notifications/:notificationId',
  protect,
  AuthController.deleteNotification
);

export default router;
