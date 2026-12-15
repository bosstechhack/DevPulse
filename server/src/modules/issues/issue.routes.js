import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import {
  assignIssue,
  createIssue,
  getIssue,
  listIssues,
  updateIssue,
  updateIssueStatus,
} from './issue.controller.js';

// Mounted at /api/v1/projects/:projectId/issues; mergeParams exposes :projectId.
export const projectIssueRoutes = Router({ mergeParams: true });
projectIssueRoutes.use(authenticate);
projectIssueRoutes.post('/', createIssue);
projectIssueRoutes.get('/', listIssues);

// Mounted at /api/v1/issues.
export const issueRoutes = Router();
issueRoutes.use(authenticate);
issueRoutes.get('/:issueId', getIssue);
issueRoutes.patch('/:issueId', updateIssue);
issueRoutes.patch('/:issueId/assignee', assignIssue);
issueRoutes.patch('/:issueId/status', updateIssueStatus);
