import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { OAuth2Client } from 'google-auth-library';
import prisma from '../config/database';
import config from '../config';
import { generateToken } from '../utils/jwt';
import { emailService } from './email.service';
import { RegisterInput, VerifyRegistrationInput, LoginInput, ForgotPasswordRequestInput, ForgotPasswordVerifyInput } from '../validators/auth.validator';

const googleClient = new OAuth2Client(config.google.clientId);
const OTP_TTL_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;

export class AuthService {
  static async register(data: RegisterInput) {
    const { name, password } = data;
    const email = normalizeEmail(data.email);

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error('User already exists with this email');
    }

    const [hashedPassword, otp] = await Promise.all([
      bcrypt.hash(password, 12),
      generateOtp(),
    ]);
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    await prisma.registrationOtp.upsert({
      where: { email },
      update: {
        name,
        passwordHash: hashedPassword,
        otpHash,
        expiresAt,
        attempts: 0,
      },
      create: {
        name,
        email,
        passwordHash: hashedPassword,
        otpHash,
        expiresAt,
      },
    });

    try {
      await emailService.sendSignupOtpEmail({
        recipientEmail: email,
        recipientName: name,
        otp,
        expiresInMinutes: OTP_TTL_MINUTES,
      });
    } catch (error) {
      await prisma.registrationOtp.deleteMany({ where: { email } });
      throw new Error(
        error instanceof Error
          ? error.message
          : 'Failed to send OTP email. Please try again.'
      );
    }

    return {
      email,
      otpSent: true,
      expiresInSeconds: OTP_TTL_MINUTES * 60,
    };
  }

  static async verifyRegistration(data: VerifyRegistrationInput) {
    const email = normalizeEmail(data.email);
    const otp = data.otp.trim();

    const pendingRegistration = await prisma.registrationOtp.findUnique({
      where: { email },
    });

    if (!pendingRegistration) {
      throw new Error('No pending signup found for this email. Please register again.');
    }

    if (pendingRegistration.expiresAt.getTime() < Date.now()) {
      await prisma.registrationOtp.delete({ where: { email } });
      throw new Error('OTP expired. Please sign up again to receive a new OTP.');
    }

    if (pendingRegistration.attempts >= OTP_MAX_ATTEMPTS) {
      await prisma.registrationOtp.delete({ where: { email } });
      throw new Error('Too many invalid attempts. Please sign up again to receive a new OTP.');
    }

    if (hashOtp(otp) !== pendingRegistration.otpHash) {
      await prisma.registrationOtp.update({
        where: { email },
        data: { attempts: { increment: 1 } },
      });
      throw new Error('Invalid OTP');
    }

    const user = await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({ where: { email } });
      if (existingUser) {
        await tx.registrationOtp.delete({ where: { email } });
        throw new Error('User already exists with this email');
      }

      const createdUser = await tx.user.create({
        data: {
          name: pendingRegistration.name,
          email,
          password: pendingRegistration.passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
          avatar: true,
          createdAt: true,
        },
      });

      await tx.registrationOtp.delete({ where: { email } });
      return createdUser;
    });

    const token = generateToken(user.id);

    return {
      user,
      token,
    };
  }

  static async login(data: LoginInput) {
    const { email, password } = data;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new Error('Invalid credentials');
    }

    // Google-only users cannot use password login
    if (!user.password) {
      throw new Error('This account uses Google sign-in. Please use "Continue with Google" to log in.');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new Error('Invalid credentials');
    }

    const token = generateToken(user.id);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        createdAt: user.createdAt,
      },
      token,
    };
  }

  static async requestForgotPasswordOtp(data: ForgotPasswordRequestInput) {
    const email = normalizeEmail(data.email);

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        password: true,
      },
    });

    // Keep response consistent to avoid email enumeration.
    if (!user || !user.password) {
      return {
        email,
        otpSent: true,
        expiresInSeconds: OTP_TTL_MINUTES * 60,
      };
    }

    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    await prisma.$executeRaw(
      Prisma.sql`
        INSERT INTO "password_reset_otps" ("email", "otpHash", "expiresAt", "attempts", "createdAt", "updatedAt")
        VALUES (${email}, ${otpHash}, ${expiresAt}, 0, NOW(), NOW())
        ON CONFLICT ("email")
        DO UPDATE SET
          "otpHash" = EXCLUDED."otpHash",
          "expiresAt" = EXCLUDED."expiresAt",
          "attempts" = 0,
          "updatedAt" = NOW()
      `
    );

    try {
      await emailService.sendPasswordResetOtpEmail({
        recipientEmail: email,
        recipientName: user.name,
        otp,
        expiresInMinutes: OTP_TTL_MINUTES,
      });
    } catch (error) {
      await prisma.$executeRaw(
        Prisma.sql`DELETE FROM "password_reset_otps" WHERE "email" = ${email}`
      );

      throw new Error(
        error instanceof Error
          ? error.message
          : 'Failed to send OTP email. Please try again.'
      );
    }

    return {
      email,
      otpSent: true,
      expiresInSeconds: OTP_TTL_MINUTES * 60,
    };
  }

  static async verifyForgotPasswordOtp(data: ForgotPasswordVerifyInput) {
    const email = normalizeEmail(data.email);
    const otp = data.otp.trim();
    const newPassword = data.newPassword;

    const rows = await prisma.$queryRaw<Array<{ email: string; otpHash: string; expiresAt: Date; attempts: number }>>(
      Prisma.sql`
        SELECT "email", "otpHash", "expiresAt", "attempts"
        FROM "password_reset_otps"
        WHERE "email" = ${email}
        LIMIT 1
      `
    );

    const resetOtp = rows[0];
    if (!resetOtp) {
      throw new Error('No password reset request found for this email. Request a new OTP.');
    }

    if (resetOtp.expiresAt.getTime() < Date.now()) {
      await prisma.$executeRaw(
        Prisma.sql`DELETE FROM "password_reset_otps" WHERE "email" = ${email}`
      );
      throw new Error('OTP expired. Request a new OTP.');
    }

    if (resetOtp.attempts >= OTP_MAX_ATTEMPTS) {
      await prisma.$executeRaw(
        Prisma.sql`DELETE FROM "password_reset_otps" WHERE "email" = ${email}`
      );
      throw new Error('Too many invalid attempts. Request a new OTP.');
    }

    if (hashOtp(otp) !== resetOtp.otpHash) {
      await prisma.$executeRaw(
        Prisma.sql`
          UPDATE "password_reset_otps"
          SET "attempts" = "attempts" + 1,
              "updatedAt" = NOW()
          WHERE "email" = ${email}
        `
      );
      throw new Error('Invalid OTP');
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        password: true,
      },
    });

    if (!user) {
      await prisma.$executeRaw(
        Prisma.sql`DELETE FROM "password_reset_otps" WHERE "email" = ${email}`
      );
      throw new Error('Account not found');
    }

    if (!user.password) {
      throw new Error('This account uses Google sign-in. Please use Google login.');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });

      await tx.$executeRaw(
        Prisma.sql`DELETE FROM "password_reset_otps" WHERE "email" = ${email}`
      );
    });

    return { message: 'Password reset successful' };
  }

  static async googleLogin(idToken: string) {
    if (!config.google.clientId) {
      throw new Error('GOOGLE_AUTH_NOT_CONFIGURED');
    }

    // Verify the Google ID token
    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: config.google.clientId,
      });
      payload = ticket.getPayload();
    } catch (error) {
      throw new Error('Invalid Google token');
    }

    if (!payload || !payload.email) {
      throw new Error('Invalid Google token payload');
    }

    const { sub: googleId, email, name, picture } = payload;

    // First, try to find user by googleId
    let user = await prisma.user.findUnique({
      where: { googleId },
    });

    if (!user) {
      // Try to find by email (existing email+password user)
      user = await prisma.user.findUnique({
        where: { email },
      });

      if (user) {
        // Link Google account to existing user
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            googleId,
            avatar: user.avatar || picture || null,
          },
        });
      } else {
        // Create a new user (Google-only, no password)
        user = await prisma.user.create({
          data: {
            name: name || email.split('@')[0],
            email,
            googleId,
            avatar: picture || null,
          },
        });
      }
    }

    const token = generateToken(user.id);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        createdAt: user.createdAt,
      },
      token,
    };
  }

  static async getUserById(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    return user;
  }

  static async updateProfile(userId: string, data: { name?: string; email?: string }) {
    const { name, email } = data;

    // Check if email is being changed and is already in use
    if (email) {
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser && existingUser.id !== userId) {
        throw new Error('Email is already in use');
      }
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(name && { name }),
        ...(email && { email }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        createdAt: true,
      },
    });

    return user;
  }

  static async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Google-only users cannot change password (they don't have one)
    if (!user.password) {
      throw new Error('Cannot change password for Google sign-in accounts. Please set a password first.');
    }

    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);

    if (!isPasswordValid) {
      throw new Error('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    return { message: 'Password changed successfully' };
  }

  static async deleteAccount(userId: string) {
    // Delete all user data in order (respecting foreign keys)
    await prisma.$transaction(async (tx) => {
      // Delete actions and decisions from user's meetings
      await tx.action.deleteMany({
        where: { meeting: { userId } },
      });

      await tx.decision.deleteMany({
        where: { meeting: { userId } },
      });

      // Delete embeddings
      await tx.embedding.deleteMany({
        where: { project: { userId } },
      });

      // Delete meetings
      await tx.meeting.deleteMany({
        where: { userId },
      });

      // Delete projects
      await tx.project.deleteMany({
        where: { userId },
      });

      // Finally, delete the user
      await tx.user.delete({
        where: { id: userId },
      });
    });

    return { message: 'Account deleted successfully' };
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

function generateOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}
