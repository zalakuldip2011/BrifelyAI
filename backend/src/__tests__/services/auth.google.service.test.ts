/**
 * AuthService Google login tests
 * Verifies Google token validation and account linking behavior.
 */

describe('AuthService.googleLogin', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('throws a clear error when Google auth is not configured', async () => {
    const verifyIdToken = jest.fn();

    jest.doMock('../../config', () => ({
      __esModule: true,
      default: {
        jwt: { secret: 'test-jwt-secret', expiresIn: '1h' },
        google: { clientId: '' },
      },
    }));

    jest.doMock('google-auth-library', () => ({
      OAuth2Client: jest.fn().mockImplementation(() => ({
        verifyIdToken,
      })),
    }));

    jest.doMock('../../config/database', () => ({
      __esModule: true,
      default: {
        user: {
          findUnique: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
        },
      },
    }));

    const { AuthService } = await import('../../services/auth.service.js');

    await expect(AuthService.googleLogin('dummy-token')).rejects.toThrow('GOOGLE_AUTH_NOT_CONFIGURED');
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('creates a new Google user when no existing account is found', async () => {
    const verifyIdToken = jest.fn().mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-123',
        email: 'google.user@example.com',
        name: 'Google User',
        picture: 'https://example.com/avatar.png',
      }),
    });

    const findUnique = jest
      .fn()
      .mockResolvedValueOnce(null) // by googleId
      .mockResolvedValueOnce(null); // by email

    const create = jest.fn().mockResolvedValue({
      id: 'new-google-user-id',
      name: 'Google User',
      email: 'google.user@example.com',
      googleId: 'google-sub-123',
      avatar: 'https://example.com/avatar.png',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    jest.doMock('../../config', () => ({
      __esModule: true,
      default: {
        jwt: { secret: 'test-jwt-secret', expiresIn: '1h' },
        google: { clientId: '123456789012-testgoogleclient.apps.googleusercontent.com' },
      },
    }));

    jest.doMock('google-auth-library', () => ({
      OAuth2Client: jest.fn().mockImplementation(() => ({
        verifyIdToken,
      })),
    }));

    jest.doMock('../../config/database', () => ({
      __esModule: true,
      default: {
        user: {
          findUnique,
          create,
          update: jest.fn(),
        },
      },
    }));

    const { AuthService } = await import('../../services/auth.service.js');

    const result = await AuthService.googleLogin('valid-id-token');

    expect(verifyIdToken).toHaveBeenCalledWith({
      idToken: 'valid-id-token',
      audience: '123456789012-testgoogleclient.apps.googleusercontent.com',
    });
    expect(create).toHaveBeenCalledWith({
      data: {
        name: 'Google User',
        email: 'google.user@example.com',
        googleId: 'google-sub-123',
        avatar: 'https://example.com/avatar.png',
      },
    });
    expect(result.user.email).toBe('google.user@example.com');
    expect(result.token).toBeDefined();
  });

  it('rejects invalid Google token payloads', async () => {
    const verifyIdToken = jest.fn().mockRejectedValue(new Error('invalid token'));

    jest.doMock('../../config', () => ({
      __esModule: true,
      default: {
        jwt: { secret: 'test-jwt-secret', expiresIn: '1h' },
        google: { clientId: '123456789012-testgoogleclient.apps.googleusercontent.com' },
      },
    }));

    jest.doMock('google-auth-library', () => ({
      OAuth2Client: jest.fn().mockImplementation(() => ({
        verifyIdToken,
      })),
    }));

    jest.doMock('../../config/database', () => ({
      __esModule: true,
      default: {
        user: {
          findUnique: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
        },
      },
    }));

    const { AuthService } = await import('../../services/auth.service.js');

    await expect(AuthService.googleLogin('bad-id-token')).rejects.toThrow('Invalid Google token');
  });
});
