import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import projectRoutes from './modules/projects/project.routes.js';
import { issueRoutes, projectIssueRoutes } from './modules/issues/issue.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

if (!env.isTest) {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}
app.use(helmet());
app.use(cors({ origin: env.clientUrl }));
// The API only exchanges small JSON documents; larger bodies are rejected with 413.
app.use(express.json({ limit: '10kb' }));

app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/projects/:projectId/issues', projectIssueRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/issues', issueRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
