import { createHash } from 'crypto';
import mongoose, { Schema, Document, Model } from 'mongoose';

// Only a hash is stored, so a database leak does not expose usable tokens.
const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

// Two tabs that wake up together send the same cookie.
const ROTATION_GRACE_MS = 10_000;

/**
 * Interface for JWT Token Blacklist documents
 */
export interface IBlacklistedToken extends Document {
  token: string;          // SHA-256 hash of the blacklisted JWT
  tokenType: 'access' | 'refresh';  // Type of token
  userId: string;         // User ID associated with the token
  reason: string;         // Reason for blacklisting
  expiresAt: Date;        // When the token naturally expires
  blacklistedAt: Date;    // When the token was blacklisted
}

/**
 * Interface for static methods
 */
interface IBlacklistedTokenModel extends Model<IBlacklistedToken> {
  addToBlacklist(token: string, tokenType: 'access' | 'refresh', userId: string, reason: string, expiresAt: Date): Promise<IBlacklistedToken>;
  isBlacklisted(token: string): Promise<boolean>;
  cleanupExpired(): Promise<number>;
}

/**
 * Schema for blacklisted JWT tokens
 * Used to maintain a list of invalidated tokens for security purposes
 */
const BlacklistedTokenSchema = new Schema<IBlacklistedToken>({
  token: {
    type: String,
    required: true,
    unique: true,
    index: true, // For fast token lookup
  },
  tokenType: {
    type: String,
    enum: ['access', 'refresh'],
    required: true,
  },
  userId: {
    type: String,
    required: true,
    index: true, // For user-specific blacklist queries
  },
  reason: {
    type: String,
    required: true,
    enum: [
      'logout',
      'rotated',
      'password_change',
      'account_suspension',
      'security_breach',
      'admin_revocation',
      'suspicious_activity',
      'expired_session',
    ],
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 }, // MongoDB TTL index - auto-delete when token expires
  },
  blacklistedAt: {
    type: Date,
    default: Date.now,
    required: true,
  },
}, {
  timestamps: false, // We have custom timestamp fields
});

/**
 * Additional indexes for performance optimization
 */
BlacklistedTokenSchema.index({ userId: 1, tokenType: 1 });
BlacklistedTokenSchema.index({ blacklistedAt: 1 });

/**
 * Static methods for the BlacklistedToken model
 */
BlacklistedTokenSchema.statics.addToBlacklist = async function(
  token: string,
  tokenType: 'access' | 'refresh',
  userId: string,
  reason: string,
  expiresAt: Date
): Promise<IBlacklistedToken> {
  try {
    return await this.create({
      token: hashToken(token),
      tokenType,
      userId,
      reason,
      expiresAt,
      blacklistedAt: new Date(),
    });
  } catch (error: unknown) {
    // Handle duplicate token errors gracefully — MongoDB duplicate-key error has code 11000
    if (error instanceof Error && 'code' in error && (error as Error & { code?: number }).code === 11000) {
      // Token already blacklisted, return existing record
      return await this.findOne({ token: hashToken(token) });
    }
    throw error;
  }
};

BlacklistedTokenSchema.statics.isBlacklisted = async function(token: string): Promise<boolean> {
  // Entries written before hashing was introduced still hold the raw token;
  // they disappear through the TTL index within the refresh token lifetime.
  const blacklistedToken = await this.findOne({
    token: { $in: [hashToken(token), token] },
  });
  return !!blacklistedToken;
};

BlacklistedTokenSchema.statics.cleanupExpired = async function(): Promise<number> {
  // This is primarily for manual cleanup since TTL index handles most cases
  const result = await this.deleteMany({
    expiresAt: { $lt: new Date() }
  });
  
  return result.deletedCount;
};

/**
 * Instance methods
 */
BlacklistedTokenSchema.methods.isExpired = function(): boolean {
  return this.expiresAt < new Date();
};

/**
 * Pre-save middleware
 */
BlacklistedTokenSchema.pre<IBlacklistedToken>('save', function () {
  // Ensure blacklistedAt is set
  if (!this.blacklistedAt) {
    this.blacklistedAt = new Date();
  }
  
  // Validate that expiresAt is in the future
  if (this.expiresAt <= new Date()) {
    throw new Error('Cannot blacklist an already expired token');
  }
});

export const BlacklistedToken = mongoose.model<IBlacklistedToken, IBlacklistedTokenModel>('BlacklistedToken', BlacklistedTokenSchema);

/**
 * Token Management Service
 * Provides high-level methods for token blacklist management
 */
export class TokenBlacklistService {
  /**
   * Add a single token to the blacklist
   */
  static async blacklistToken(
    token: string,
    tokenType: 'access' | 'refresh',
    userId: string,
    reason: string,
    expiresAt: Date
  ): Promise<void> {
    await BlacklistedToken.addToBlacklist(token, tokenType, userId, reason, expiresAt);
  }

  /**
   * Check if a token is blacklisted
   */
  static async isTokenBlacklisted(token: string): Promise<boolean> {
    return await BlacklistedToken.isBlacklisted(token);
  }

  /**
   * Marks a refresh token as used. Exactly one caller wins, also when two
   * requests arrive at the same time.
   * - fresh: first use
   * - repeated: used moments ago, e.g. by a second browser tab
   * - reused: used earlier or revoked, so it may have been stolen
   */
  static async consumeRefreshToken(
    token: string,
    userId: string,
    expiresAt: Date
  ): Promise<'fresh' | 'repeated' | 'reused'> {
    try {
      await BlacklistedToken.create({
        token: hashToken(token),
        tokenType: 'refresh',
        userId,
        reason: 'rotated',
        expiresAt,
      });
      return 'fresh';
    } catch (error: unknown) {
      if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error;
    }
    const entry = await BlacklistedToken.findOne({ token: hashToken(token) });
    const age = Date.now() - (entry?.blacklistedAt.getTime() ?? 0);
    return entry?.reason === 'rotated' && age < ROTATION_GRACE_MS ? 'repeated' : 'reused';
  }

  /**
   * Lists revoked tokens for the admin view, without the token hashes
   */
  static async list(query: {
    userId?: string;
    tokenType?: 'access' | 'refresh';
    reason?: string;
    page: number;
    limit: number;
  }): Promise<IBlacklistedToken[]> {
    const filter: Record<string, string> = {};
    if (query.userId) filter.userId = query.userId;
    if (query.tokenType) filter.tokenType = query.tokenType;
    if (query.reason) filter.reason = query.reason;
    const tokens = await BlacklistedToken.find(filter)
      .sort({ blacklistedAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .select('-token')
      .lean();
    return tokens as unknown as IBlacklistedToken[];
  }

  /**
   * Clean up expired tokens manually (TTL index handles this automatically)
   */
  static async cleanupExpiredTokens(): Promise<number> {
    return await BlacklistedToken.cleanupExpired();
  }

  /**
   * Get blacklist statistics
   */
  static async getBlacklistStats(): Promise<{
    totalBlacklisted: number;
    byType: { access: number; refresh: number };
    byReason: Record<string, number>;
  }> {
    const [totalCount, typeStats, reasonStats] = await Promise.all([
      BlacklistedToken.countDocuments(),
      BlacklistedToken.aggregate([
        {
          $group: {
            _id: '$tokenType',
            count: { $sum: 1 }
          }
        }
      ]),
      BlacklistedToken.aggregate([
        {
          $group: {
            _id: '$reason',
            count: { $sum: 1 }
          }
        }
      ])
    ]);

    type AggBucket = { _id: string; count: number };

    const byType = (typeStats as AggBucket[]).reduce<{ access: number; refresh: number }>(
      (acc, item) => {
        if (item._id === 'access' || item._id === 'refresh') {
          acc[item._id] = item.count;
        }
        return acc;
      },
      { access: 0, refresh: 0 }
    );

    const byReason = (reasonStats as AggBucket[]).reduce<Record<string, number>>((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {});

    return {
      totalBlacklisted: totalCount,
      byType,
      byReason
    };
  }
}