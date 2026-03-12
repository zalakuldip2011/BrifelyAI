import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import { registerSchema, loginSchema } from '../validators/auth.validator';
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
  '/login',
  authLimiter,
  validate(loginSchema),
  AuthController.login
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

router.delete(
  '/account',
  protect,
  AuthController.deleteAccount
);

export default router;
