import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import {
  addMember,
  createProject,
  getProject,
  listProjects,
  updateProject,
} from './project.controller.js';

const router = Router();

// Every project route requires a valid token.
router.use(authenticate);

router.post('/', createProject);
router.get('/', listProjects);
router.get('/:projectId', getProject);
router.patch('/:projectId', updateProject);
router.post('/:projectId/members', addMember);

export default router;
