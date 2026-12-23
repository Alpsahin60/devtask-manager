import { Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt';
import { AuthRequest, JwtPayload } from '../types';
import { AppError } from './errorMiddleware';
import { User } from '../models/User';

/** True if an admin ended the session after this token was issued. */
export const isSessionRevoked = (
  token: JwtPayload,
  account: { sessionsInvalidBefore?: Date }
): boolean =>
  !!account.sessionsInvalidBefore &&
  (token.iat ?? 0) * 1000 < account.sessionsInvalidBefore.getTime();

/**
 * Protects routes by verifying the JWT access token with blacklist checking.
 *
 * Token lookup order:
 * 1. Authorization header: "Bearer <token>"
 * 2. httpOnly cookie: "accessToken"
 *
 * On success, attaches the decoded payload to req.user so controllers
 * can identify the requesting user. Ended sessions and deleted accounts are
 * rejected at once, not only when the token expires.
 */
export const protect = async (req: AuthRequest, _res: Response, next: NextFunction): Promise<void> => {
  try {
    let token: string | undefined;

    // Check Authorization header first
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    // Fall back to httpOnly cookie
    if (!token && typeof req.cookies?.accessToken === 'string') {
      token = req.cookies.accessToken;
    }

    if (!token) {
      throw new AppError('Authentication required — no token provided', 401);
    }

    // Enhanced verification with blacklist checking
    const decoded = await verifyAccessToken(token);
    const account = await User.findById(decoded.userId).select('sessionsInvalidBefore');
    if (!account || isSessionRevoked(decoded, account)) {
      throw new AppError('Authentication failed — session has ended', 401);
    }
    req.user = decoded;
    next();
  } catch (error: unknown) {
    // Handle token revocation errors
    if (error instanceof Error && error.message === 'Token has been revoked') {
      next(new AppError('Authentication failed — token has been revoked', 401));
    } else {
      next(error);
    }
  }
};
