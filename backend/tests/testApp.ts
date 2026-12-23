import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import { errorHandler } from '../src/middleware/errorMiddleware';
import authRoutes from '../src/routes/authRoutes';
import taskRoutes from '../src/routes/taskRoutes';
import sprintRoutes from '../src/routes/sprintRoutes';
import adminRoutes from '../src/routes/adminRoutes';

// Test-only app factory — mirrors the route mounting in src/index.ts but
// without the global security middleware (rate limiting, CSP, HTTPS enforcer)
// so the tests can exercise the controllers under deterministic conditions.
export const buildTestApp = (): Express => {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());

  app.use('/api/auth', authRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/sprints', sprintRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(errorHandler);
  return app;
};
