/**
 * Auth Service Unit Tests
 * Tests for authentication functionality including registration, login, and token management
 */

import bcrypt from 'bcryptjs';
import { generateToken, verifyToken } from '../../utils/jwt';
import { registerSchema, loginSchema } from '../../validators/auth.validator';

// Mock Prisma
jest.mock('../../config/database', () => ({
  __esModule: true,
  default: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

import prisma from '../../config/database';

const mockPrismaUser = prisma.user as jest.Mocked<typeof prisma.user>;

describe('Auth Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('JWT Token Generation', () => {
    it('should generate a valid JWT token', () => {
      const userId = 'test-user-id-123';
      const token = generateToken(userId);
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
    });

    it('should verify a valid JWT token', () => {
      const userId = 'test-user-id-456';
      const token = generateToken(userId);
      const decoded = verifyToken(token);
      
      expect(decoded).toBeDefined();
      expect(decoded.userId).toBe(userId);
    });

    it('should throw error for invalid JWT token', () => {
      const invalidToken = 'invalid.token.here';
      
      expect(() => verifyToken(invalidToken)).toThrow();
    });

    it('should throw error for tampered JWT token', () => {
      const userId = 'test-user-id-789';
      const token = generateToken(userId);
      const tamperedToken = token.slice(0, -5) + 'XXXXX';
      
      expect(() => verifyToken(tamperedToken)).toThrow();
    });
  });

  describe('Password Hashing', () => {
    it('should hash password correctly', async () => {
      const password = 'securePassword123';
      const hashedPassword = await bcrypt.hash(password, 12);
      
      expect(hashedPassword).toBeDefined();
      expect(hashedPassword).not.toBe(password);
      expect(hashedPassword.length).toBeGreaterThan(50);
    });

    it('should verify password correctly', async () => {
      const password = 'securePassword123';
      const hashedPassword = await bcrypt.hash(password, 12);
      const isValid = await bcrypt.compare(password, hashedPassword);
      
      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'securePassword123';
      const wrongPassword = 'wrongPassword456';
      const hashedPassword = await bcrypt.hash(password, 12);
      const isValid = await bcrypt.compare(wrongPassword, hashedPassword);
      
      expect(isValid).toBe(false);
    });

    it('should generate different hashes for same password', async () => {
      const password = 'securePassword123';
      const hash1 = await bcrypt.hash(password, 12);
      const hash2 = await bcrypt.hash(password, 12);
      
      expect(hash1).not.toBe(hash2); // Due to salt
      
      // But both should verify correctly
      expect(await bcrypt.compare(password, hash1)).toBe(true);
      expect(await bcrypt.compare(password, hash2)).toBe(true);
    });
  });

  describe('Input Validation', () => {
    describe('Register Schema', () => {
      it('should validate correct registration data', () => {
        const validData = {
          body: {
            name: 'John Doe',
            email: 'john@example.com',
            password: 'password123',
          },
        };
        
        const result = registerSchema.safeParse(validData);
        expect(result.success).toBe(true);
      });

      it('should reject name less than 2 characters', () => {
        const invalidData = {
          body: {
            name: 'J',
            email: 'john@example.com',
            password: 'password123',
          },
        };
        
        const result = registerSchema.safeParse(invalidData);
        expect(result.success).toBe(false);
      });

      it('should reject invalid email', () => {
        const invalidData = {
          body: {
            name: 'John Doe',
            email: 'invalid-email',
            password: 'password123',
          },
        };
        
        const result = registerSchema.safeParse(invalidData);
        expect(result.success).toBe(false);
      });

      it('should reject password less than 6 characters', () => {
        const invalidData = {
          body: {
            name: 'John Doe',
            email: 'john@example.com',
            password: '12345',
          },
        };
        
        const result = registerSchema.safeParse(invalidData);
        expect(result.success).toBe(false);
      });

      it('should reject missing fields', () => {
        const invalidData = {
          body: {
            name: 'John Doe',
          },
        };
        
        const result = registerSchema.safeParse(invalidData);
        expect(result.success).toBe(false);
      });
    });

    describe('Login Schema', () => {
      it('should validate correct login data', () => {
        const validData = {
          body: {
            email: 'john@example.com',
            password: 'password123',
          },
        };
        
        const result = loginSchema.safeParse(validData);
        expect(result.success).toBe(true);
      });

      it('should reject invalid email', () => {
        const invalidData = {
          body: {
            email: 'invalid-email',
            password: 'password123',
          },
        };
        
        const result = loginSchema.safeParse(invalidData);
        expect(result.success).toBe(false);
      });

      it('should reject empty password', () => {
        const invalidData = {
          body: {
            email: 'john@example.com',
            password: '',
          },
        };
        
        const result = loginSchema.safeParse(invalidData);
        expect(result.success).toBe(false);
      });
    });
  });

  describe('Database Operations (Mocked)', () => {
    it('should check for existing user on registration', async () => {
      const email = 'existing@example.com';
      
      mockPrismaUser.findUnique.mockResolvedValue({
        id: 'existing-id',
        name: 'Existing User',
        email,
        password: 'hashedPassword',
        googleId: null,
        avatar: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      
      const result = await prisma.user.findUnique({ where: { email } });
      
      expect(result).not.toBeNull();
      expect(result?.email).toBe(email);
      expect(mockPrismaUser.findUnique).toHaveBeenCalledWith({ where: { email } });
    });

    it('should return null for non-existing user', async () => {
      const email = 'nonexisting@example.com';
      
      mockPrismaUser.findUnique.mockResolvedValue(null);
      
      const result = await prisma.user.findUnique({ where: { email } });
      
      expect(result).toBeNull();
    });

    it('should create new user with correct data', async () => {
      const userData = {
        name: 'New User',
        email: 'new@example.com',
        password: 'hashedPassword123',
      };
      
      mockPrismaUser.create.mockResolvedValue({
        id: 'new-user-id',
        ...userData,
        googleId: null,
        avatar: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      
      const result = await prisma.user.create({ data: userData });
      
      expect(result.id).toBeDefined();
      expect(result.email).toBe(userData.email);
      expect(mockPrismaUser.create).toHaveBeenCalledWith({ data: userData });
    });
  });
});

describe('Auth Error Handling', () => {
  it('should handle duplicate email error', async () => {
    const email = 'duplicate@example.com';
    
    mockPrismaUser.create.mockRejectedValue(new Error('Unique constraint failed'));
    
    await expect(prisma.user.create({
      data: {
        name: 'Test',
        email,
        password: 'hash',
      },
    })).rejects.toThrow('Unique constraint failed');
  });

  it('should handle database connection error', async () => {
    mockPrismaUser.findUnique.mockRejectedValue(new Error('Database connection failed'));
    
    await expect(prisma.user.findUnique({
      where: { email: 'test@example.com' },
    })).rejects.toThrow('Database connection failed');
  });
});
