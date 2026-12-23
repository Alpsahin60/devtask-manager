import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import { connectDatabase } from './config/database';
import { assertSecureConfig, isProduction, trustedProxyHops } from './config/security';
import { AppError, errorHandler } from './middleware/errorMiddleware';
import { 
  securityHeaders, 
  httpsEnforcer, 
  noCache, 
  apiSecurity, 
  requestSizeLimiter 
} from './middleware/securityMiddleware';
import authRoutes from './routes/authRoutes';
import taskRoutes from './routes/taskRoutes';
import adminRoutes from './routes/adminRoutes';
import sprintRoutes from './routes/sprintRoutes';

assertSecureConfig();

const app = express();
app.set('trust proxy', trustedProxyHops());
const PORT = process.env.PORT ?? 5000;

// ─── Security Middleware ──────────────────────────────────────────────────────

// HTTPS redirection in production
app.use(httpsEnforcer);

// Enhanced security headers with CSP, HSTS, etc.
app.use(securityHeaders);

// Request size limiting to prevent large payload attacks
app.use(requestSizeLimiter('10mb'));

// CORS: allow requests from configured frontend origins
const allowedOrigins = (process.env.CLIENT_URL ?? 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. curl, Postman)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new AppError('Origin not allowed', 403));
      }
    },
    maxAge: 600, // browsers may reuse a preflight for ten minutes
    credentials: true, // required for cookies to be sent cross-origin
  })
);

// After CORS, so that the browser can read a 429 and preflights do not count.
// Rate limiting is only applied in production — no interference during development
if (isProduction()) {
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 600, // loading the board takes about 8 requests
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please try again later' },
  });
  app.use('/api', limiter);

  // Stricter limit on login/register to prevent brute-force attacks
  const authLimiter = rateLimit({
    windowMs: 8 * 60 * 1000, // 8 minutes
    max: 8, // limit each IP to 8 auth attempts per windowMs
    message: { success: false, message: 'Too many auth attempts, please try again later' },
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  
  // Even stricter limit for password reset to prevent abuse
  const passwordResetLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3, // limit each IP to 3 password reset attempts per hour
    message: { success: false, message: 'Too many password reset attempts, please try again later' },
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/auth/forgot-password', passwordResetLimiter);
  app.use('/api/auth/reset-password', passwordResetLimiter);
}

// ─── Body Parsing ─────────────────────────────────────────────────────────────

app.use(express.json({ limit: '10kb' })); // prevent large payload attacks
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ─── Routes ───────────────────────────────────────────────────────────────────

app.get('/api/health', (_req, res) => {
  res.status(200).json({ success: true, message: 'Server is running' });
});

// Apply API security headers to all API routes
app.use('/api', apiSecurity);

// Apply no-cache headers to authentication routes
app.use('/api/auth', noCache);

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/sprints', sprintRoutes);
app.use('/api/admin', adminRoutes);

// 404 handler for unknown routes
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────

// Must be registered AFTER all routes
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────

const start = async (): Promise<void> => {
  await connectDatabase();

  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV ?? 'production'}`);
  });
};

start();

export default app;
