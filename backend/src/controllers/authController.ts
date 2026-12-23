import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { adminEmails, isProduction } from '../config/security';
import { isSessionRevoked } from '../middleware/authMiddleware';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  verifyRefreshTokenSignature,
  getTokenExpiration,
} from '../utils/jwt';
import { AppError } from '../middleware/errorMiddleware';
import { SecurityService } from '../services/SecurityService';
import { TokenBlacklistService } from '../models/BlacklistedToken';
import { AuthRequest, JwtPayload } from '../types';
import type { RegisterInput, LoginInput } from '../schemas/authSchemas';

// Validation schemas live in schemas/authSchemas.ts — single source of truth.
// Routes apply them via validate(); controllers consume the inferred types
// for type-safety only and trust the already-validated req.body.

// ─── Cookie Helper ────────────────────────────────────────────────────────────

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,       // not accessible via JS — protects against XSS
  secure: isProduction(), // HTTPS only in prod
  sameSite: 'strict' as const, // CSRF protection
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  path: '/api/auth',   // cookie only sent to auth endpoints
};

// Compared when the e-mail is unknown, so both cases take equally long.
const DUMMY_HASH = bcrypt.hashSync('no such account', 12);

// ─── Controllers ─────────────────────────────────────────────────────────────

/**
 * POST /api/auth/register
 * Creates a new user account with enhanced security logging.
 */
export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, email, password } = req.body as RegisterInput;
    const clientInfo = SecurityService.getClientInfo(req);

    // Check for suspicious registration activity
    const isSuspicious = await SecurityService.checkSuspiciousActivity(email, clientInfo.ipAddress);
    if (isSuspicious) {
      await SecurityService.logEvent({
        eventType: 'registration_blocked',
        userId: undefined,
        email,
        ipAddress: clientInfo.ipAddress,
        userAgent: clientInfo.userAgent,
        details: { reason: 'Suspicious activity detected' }
      });
      throw new AppError('Suspicious activity detected. Please try again later.', 429);
    }

    // An address listed in ADMIN_EMAILS but not registered yet must not be free
    // for the first visitor to claim.
    const existingUser = await User.findOne({ email });
    if (existingUser || adminEmails().includes(email)) {
      await SecurityService.logEvent({
        eventType: 'registration_failed',
        userId: undefined,
        email,
        ipAddress: clientInfo.ipAddress,
        userAgent: clientInfo.userAgent,
        details: { reason: 'Email already exists' }
      });
      throw new AppError('Email already in use', 409);
    }

    const user = await User.create({ name, email, password });

    const payload = { userId: user._id.toString(), email: user.email };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    // Log successful registration
    await SecurityService.logEvent({
      eventType: 'registration_success',
      userId: user._id.toString(),
      email: user.email,
      ipAddress: clientInfo.ipAddress,
      userAgent: clientInfo.userAgent,
      details: { registrationTime: new Date() }
    });

    res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        user: { id: user._id, name: user.name, email: user.email },
        accessToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/login
 * Authenticates user credentials and issues JWT tokens with enhanced security.
 */
export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password } = req.body as LoginInput;
    const clientInfo = SecurityService.getClientInfo(req);

    // Check for suspicious activity first
    const isSuspicious = await SecurityService.checkSuspiciousActivity(email, clientInfo.ipAddress);
    if (isSuspicious) {
      throw new AppError('Suspicious activity detected. Please try again later.', 429);
    }

    // Explicitly select password and security fields
    const user = await User.findOne({ email }).select('+password +loginAttempts +lockedUntil +isLocked');
    
    if (!user) {
      await bcrypt.compare(password, DUMMY_HASH);
      // Log failed attempt even for non-existent users (prevents user enumeration detection)
      await SecurityService.logEvent({
        email,
        ...clientInfo,
        eventType: 'login_failure',
        details: 'Invalid email',
      });
      throw new AppError('Invalid email or password', 401);
    }

    // Check if account is locked
    if (user.isAccountLocked()) {
      await SecurityService.logEvent({
        userId: user._id.toString(),
        email,
        ...clientInfo,
        eventType: 'login_failure',
        details: 'Account locked',
      });
      throw new AppError('Account is temporarily locked due to multiple failed login attempts. Please try again later.', 423);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      // Increment failed login attempts
      const isNowLocked = await user.incLoginAttempts();
      
      await SecurityService.logEvent({
        userId: user._id.toString(),
        email,
        ...clientInfo,
        eventType: isNowLocked ? 'account_locked' : 'login_failure',
        details: isNowLocked ? 'Account locked after max attempts' : `Failed attempt #${user.loginAttempts + 1}`,
      });

      throw new AppError(
        isNowLocked 
          ? 'Account has been locked due to multiple failed login attempts. Please try again in 15 minutes.' 
          : 'Invalid email or password', 
        401
      );
    }

    // Successful login - reset login attempts
    if (user.loginAttempts > 0) {
      await user.resetLoginAttempts();
    }

    // Log successful login
    await SecurityService.logEvent({
      userId: user._id.toString(),
      email,
      ...clientInfo,
      eventType: 'login_success',
    });

    // The demo password may be known, so the read-only flag has to come from
    // the account itself and not from the login route that was used.
    const payload = { userId: user._id.toString(), email: user.email, isDemo: user.isDemo };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: { 
          id: user._id, 
          name: user.name, 
          email: user.email,
          isDemo: user.isDemo,
          twoFactorEnabled: user.twoFactorEnabled 
        },
        accessToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/refresh
 * Exchanges the refresh cookie for a new access token and a new refresh
 * cookie. Each refresh token works once. If an old one shows up again, it may
 * have been stolen, so all sessions of the account end.
 */
export const refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const token: unknown = req.cookies?.refreshToken;
    if (typeof token !== 'string') throw new AppError('No refresh token provided', 401);

    const clientInfo = SecurityService.getClientInfo(req);
    const reject = async (reason: string, userId?: string): Promise<never> => {
      await SecurityService.logEvent({
        ...clientInfo,
        eventType: 'token_refresh_failed',
        userId,
        details: { reason },
      });
      res.clearCookie('refreshToken', { path: REFRESH_COOKIE_OPTIONS.path });
      throw new AppError('Invalid refresh token', 401);
    };

    let decoded: JwtPayload;
    try {
      decoded = verifyRefreshTokenSignature(token);
    } catch {
      return await reject('Invalid or expired token');
    }

    const user = await User.findById(decoded.userId);
    if (!user) return await reject('User not found');
    const userId = user._id.toString();
    if (isSessionRevoked(decoded, user)) return await reject('Session revoked', userId);

    const use = await TokenBlacklistService.consumeRefreshToken(
      token,
      userId,
      getTokenExpiration(token)
    );
    if (use === 'reused') {
      // The demo account is shared, one visitor must not end everyone's session.
      if (!user.isDemo) {
        await User.updateOne({ _id: user._id }, { sessionsInvalidBefore: new Date() });
      }
      return await reject('Refresh token used twice', userId);
    }

    const payload = { userId, email: user.email, isDemo: user.isDemo };
    const accessToken = generateAccessToken(payload);
    res.cookie('refreshToken', generateRefreshToken(payload), REFRESH_COOKIE_OPTIONS);

    await SecurityService.logEvent({
      ...clientInfo,
      eventType: 'token_refresh_success',
      userId,
      email: user.email,
    });
    res.status(200).json({ success: true, message: 'Token refreshed', data: { accessToken } });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/logout
 * Clears the refresh token cookie and blacklists the token with security logging.
 */
export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    const clientInfo = SecurityService.getClientInfo(req);
    const refreshToken = req.cookies?.refreshToken;
    let userId = null;
    let userEmail = null;

    // Try to get user info from refresh token if available
    if (refreshToken) {
      try {
        const decoded = await verifyRefreshToken(String(refreshToken));
        const user = await User.findById(decoded.userId);
        if (user) {
          userId = user._id.toString();
          userEmail = user.email;

          // Get token expiration date
          const tokenExpiration = getTokenExpiration(refreshToken);

          // Blacklist the refresh token
          await TokenBlacklistService.blacklistToken(
            refreshToken,
            'refresh',
            userId,
            'logout',
            tokenExpiration
          );

          // Also try to blacklist access token from Authorization header if present
          const authHeader = req.headers.authorization;
          if (authHeader?.startsWith('Bearer ')) {
            const accessToken = authHeader.split(' ')[1];
            try {
              const accessTokenExpiration = getTokenExpiration(accessToken);
              await TokenBlacklistService.blacklistToken(
                accessToken,
                'access',
                userId,
                'logout',
                accessTokenExpiration
              );
            } catch {
              // Access token might be invalid, but that's okay for logout
            }
          }
        }
      } catch {
        // Token invalid or expired, but still proceed with logout
      }
    }

    // Without a valid session there is nothing to record. Otherwise anyone
    // could fill the log.
    if (userId) await SecurityService.logEvent({
      eventType: 'logout_success',
      userId: userId || undefined,
      email: userEmail || undefined,
      ipAddress: clientInfo.ipAddress,
      userAgent: clientInfo.userAgent,
      details: { 
        logoutTime: new Date(),
        tokenBlacklisted: !!refreshToken
      }
    });

    res.clearCookie('refreshToken', { path: '/api/auth' });
    res.status(200).json({ 
      success: true, 
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    // Even if blacklisting or logging fails, we should still log out the user
    res.clearCookie('refreshToken', { path: '/api/auth' });
    res.status(200).json({ 
      success: true, 
      message: 'Logged out successfully' 
    });
  }
};

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile.
 */
export const getMe = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = await User.findById(req.user?.userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.status(200).json({
      success: true,
      message: 'User profile retrieved',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          isDemo: user.isDemo,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/demo-login
 * Issues a JWT for the seeded demo account so recruiters can browse the app
 * without registering. The endpoint never accepts credentials — it simply
 * looks up the user marked `isDemo: true`. The resulting access token carries
 * `isDemo: true` in its payload so write routes can reject mutations at the
 * edge via `requireNotDemo`.
 */
export const demoLogin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const demoUser = await User.findOne({ isDemo: true });
    if (!demoUser) {
      throw new AppError(
        'Demo-Account ist nicht eingerichtet. Bitte spaeter erneut probieren.',
        503
      );
    }

    const clientInfo = SecurityService.getClientInfo(req);
    const payload = {
      userId: demoUser._id.toString(),
      email: demoUser.email,
      isDemo: true,
    };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    await SecurityService.logEvent({
      eventType: 'login_success',
      userId: demoUser._id.toString(),
      email: demoUser.email,
      ipAddress: clientInfo.ipAddress,
      userAgent: clientInfo.userAgent,
      details: { reason: 'demo-login' },
    });

    res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);
    res.status(200).json({
      success: true,
      message: 'Demo session started',
      data: {
        user: {
          id: demoUser._id,
          name: demoUser.name,
          email: demoUser.email,
          isDemo: true,
        },
        accessToken,
      },
    });
  } catch (error) {
    next(error);
  }
};
