import { Request } from 'express';
import type { QueryFilter, Types } from 'mongoose';
import { isProduction } from '../config/security';
import { SecurityEvent, ISecurityEvent, ISecurityEventDocument } from '../models/SecurityEvent';

export interface SecurityEventData {
  userId?: string;
  email?: string;
  ipAddress: string;
  userAgent?: string;
  eventType: 'login_success' | 'login_failure' | 'account_locked' | 'password_reset' | 'suspicious_activity' |
            'registration_success' | 'registration_failed' | 'registration_blocked' |
            'token_refresh_success' | 'token_refresh_failed' | 'token_refresh_blocked' |
            'logout_success' | 'admin_action';
  details?: Record<string, unknown> | string;
}

// Shape of a security event after `.lean()` — plain object, no Mongoose methods
type LeanSecurityEvent = ISecurityEvent & {
  _id: Types.ObjectId;
};

// Aggregation result shapes
type DailyTrendBucket = {
  _id: { date: string; type: string };
  count: number;
};

type TopIPBucket = {
  _id: string;
  count: number;
  lastSeen: Date;
  eventTypes: string[];
};

type EventTypeBucket = {
  _id: string;
  count: number;
};

type DailyCountBucket = {
  _id: string;
  count: number;
};

type EventStatistics = {
  totalEvents: number;
  eventTypes: EventTypeBucket[];
  dailyStats: DailyCountBucket[];
  period: { days: number; startDate: Date; endDate: Date };
};

type SuspiciousActivityRow = {
  id: Types.ObjectId;
  type: LeanSecurityEvent['eventType'];
  email?: string;
  ipAddress: string;
  timestamp: Date;
  details?: Record<string, unknown> | string;
};

const MAX_USER_AGENT_LENGTH = 256;
const MAX_FAILURES_PER_ADDRESS = 5;

/**
 * Security Service for logging and monitoring security events
 */
export class SecurityService {
  /**
   * Log a security event to the database
   */
  static async logEvent(eventData: SecurityEventData): Promise<void> {
    try {
      await SecurityEvent.create({
        ...eventData,
        timestamp: new Date(),
      });
      
      // Also log to console for immediate visibility
      console.log(`[SECURITY] ${new Date().toISOString()} - ${eventData.eventType}: ${eventData.email || 'unknown'} from ${eventData.ipAddress}`);
      
      // In production, you might want to send to external monitoring service
      if (isProduction() && eventData.eventType === 'suspicious_activity') {
        console.warn(`[SECURITY ALERT] Suspicious activity detected: ${eventData.details}`);
      }
    } catch (error) {
      console.error('Failed to log security event:', error);
      // Don't throw - logging failure shouldn't break the app
    }
  }

  /**
   * Extract client information from Express request
   */
  static getClientInfo(req: Request): { ipAddress: string; userAgent?: string } {
    return {
      ipAddress: req.ip || req.socket.remoteAddress || 'unknown',
      userAgent: (req.get('User-Agent') || 'unknown').slice(0, MAX_USER_AGENT_LENGTH),
    };
  }

  /**
   * Blocks further attempts for one account from one address after several
   * failures since the last successful login. Failures from other addresses
   * are only reported: blocking on them would let anyone lock out an account.
   */
  static async checkSuspiciousActivity(email: string, ipAddress: string): Promise<boolean> {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const lastSuccess = await SecurityEvent.findOne({
      email,
      ipAddress,
      eventType: 'login_success',
      timestamp: { $gte: oneHourAgo },
    }).sort({ timestamp: -1 });
    const since = lastSuccess?.timestamp ?? oneHourAgo;

    const failedAttempts = await SecurityEvent.countDocuments({
      email,
      ipAddress,
      eventType: 'login_failure',
      timestamp: { $gt: since },
    });
    const distinctIPs = await SecurityEvent.distinct('ipAddress', {
      email,
      eventType: 'login_failure',
      timestamp: { $gte: oneHourAgo },
    });

    const blocked = failedAttempts >= MAX_FAILURES_PER_ADDRESS;
    if (blocked || distinctIPs.length >= 3) {
      await this.logEvent({
        email,
        ipAddress,
        eventType: 'suspicious_activity',
        details: `${failedAttempts} failed logins from this address, ${distinctIPs.length} addresses in total`,
      });
    }
    return blocked;
  }

  /**
   * Get recent security events for dashboard
   */
  static async getRecentSecurityEvents(limit: number = 10): Promise<LeanSecurityEvent[]> {
    return await SecurityEvent.find()
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean<LeanSecurityEvent[]>();
  }

  /**
   * Get suspicious activities summary
   */
  static async getSuspiciousActivities(limit: number = 5): Promise<SuspiciousActivityRow[]> {
    const suspiciousEvents = await SecurityEvent.find({
      eventType: { $in: ['login_failure', 'account_locked', 'suspicious_activity'] }
    })
    .sort({ timestamp: -1 })
    .limit(limit)
    .lean<LeanSecurityEvent[]>();

    return suspiciousEvents.map(event => ({
      id: event._id,
      type: event.eventType,
      email: event.email,
      ipAddress: event.ipAddress,
      timestamp: event.timestamp || new Date(),
      details: event.details
    }));
  }

  /**
   * Get security events with advanced filtering
   */
  static async getSecurityEventsWithFilter(filter: {
    userId?: string;
    eventType?: string;
    startDate?: Date;
    endDate?: Date;
    ipAddress?: string;
    page: number;
    limit: number;
  }): Promise<LeanSecurityEvent[]> {
    const query: QueryFilter<ISecurityEventDocument> = {};

    if (filter.userId) query.userId = filter.userId;
    if (filter.eventType) query.eventType = filter.eventType as ISecurityEventDocument['eventType'];
    if (filter.ipAddress) query.ipAddress = filter.ipAddress;
    if (filter.startDate || filter.endDate) {
      const timestampRange: { $gte?: Date; $lte?: Date } = {};
      if (filter.startDate) timestampRange.$gte = filter.startDate;
      if (filter.endDate) timestampRange.$lte = filter.endDate;
      query.timestamp = timestampRange;
    }

    const skip = (filter.page - 1) * filter.limit;

    return await SecurityEvent.find(query)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(filter.limit)
      .lean<LeanSecurityEvent[]>();
  }

  /**
   * Get distinct users from security events
   */
  static async getDistinctUsersFromEvents(
    eventTypes: ISecurityEvent['eventType'][],
    since: Date
  ): Promise<string[]> {
    const result = await SecurityEvent.distinct('userId', {
      eventType: { $in: eventTypes },
      timestamp: { $gte: since },
      userId: { $ne: null }
    });

    return result.map(id => id.toString());
  }

  /**
   * Get login trends for analytics
   */
  static async getLoginTrends(startDate: Date, endDate: Date): Promise<DailyTrendBucket[]> {
    const trends = await SecurityEvent.aggregate<DailyTrendBucket>([
      {
        $match: {
          eventType: { $in: ['login_success', 'login_failure'] },
          timestamp: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
            type: '$eventType'
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.date': 1 }
      }
    ]);

    return trends;
  }

  /**
   * Get error trends for analytics
   */
  static async getErrorTrends(startDate: Date, endDate: Date): Promise<DailyTrendBucket[]> {
    const errorTypes = [
      'login_failure',
      'token_refresh_failed',
      'registration_failed',
      'account_locked'
    ];

    return await SecurityEvent.aggregate<DailyTrendBucket>([
      {
        $match: {
          eventType: { $in: errorTypes },
          timestamp: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
            type: '$eventType'
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.date': 1 }
      }
    ]);
  }

  /**
   * Get top IP addresses for analytics
   */
  static async getTopIPs(
    startDate: Date, 
    endDate: Date, 
    limit: number = 10
  ): Promise<TopIPBucket[]> {
    return await SecurityEvent.aggregate<TopIPBucket>([
      {
        $match: {
          timestamp: { $gte: startDate, $lte: endDate },
          ipAddress: { $ne: null }
        }
      },
      {
        $group: {
          _id: '$ipAddress',
          count: { $sum: 1 },
          lastSeen: { $max: '$timestamp' },
          eventTypes: { $addToSet: '$eventType' }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: limit
      }
    ]);
  }

  /**
   * Get event type distribution for analytics
   */
  static async getEventDistribution(startDate: Date, endDate: Date): Promise<EventTypeBucket[]> {
    return await SecurityEvent.aggregate<EventTypeBucket>([
      {
        $match: {
          timestamp: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: '$eventType',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);
  }

  /**
   * Clean up old security events (data retention)
   */
  static async cleanupOldEvents(retentionDays: number = 90): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const result = await SecurityEvent.deleteMany({
      timestamp: { $lt: cutoffDate }
    });

    return result.deletedCount;
  }

  /**
   * Get security event statistics
   */
  static async getEventStatistics(days: number = 30): Promise<EventStatistics> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const [totalEvents, eventTypes, dailyStats] = await Promise.all([
      SecurityEvent.countDocuments({ timestamp: { $gte: startDate } }),
      SecurityEvent.aggregate<EventTypeBucket>([
        { $match: { timestamp: { $gte: startDate } } },
        { $group: { _id: '$eventType', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      SecurityEvent.aggregate<DailyCountBucket>([
        { $match: { timestamp: { $gte: startDate } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
            count: { $sum: 1 }
          }
        },
        { $sort: { '_id': 1 } }
      ])
    ]);

    return {
      totalEvents,
      eventTypes,
      dailyStats,
      period: { days, startDate, endDate: new Date() }
    };
  }
}