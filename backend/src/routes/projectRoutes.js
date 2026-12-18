import { Router } from 'express';
import { deleteMember, getProject, getTeam, patchProject, archiveProject, getProjects, postMember, postProject } from '../controllers/projectController.js';
import { requireAuth } from '../middleware/auth.js';
import { loadProjectMembership, requireProjectRole, requireWritableProject } from '../middleware/projectAccess.js';
import issueRoutes from './issueRoutes.js';
import releaseRoutes from './releaseRoutes.js';

const router = Router();
router.use(requireAuth);
router.use('/:projectId/issues', issueRoutes);
router.use('/:projectId/releases', releaseRoutes);
router.get('/', getProjects);
router.post('/', postProject);
router.get('/:projectId', loadProjectMembership, getProject);
router.get('/:projectId/team', loadProjectMembership, getTeam);
router.patch('/:projectId', loadProjectMembership, requireProjectRole('admin'), patchProject);
router.post('/:projectId/members', loadProjectMembership, requireProjectRole('admin'), requireWritableProject, postMember);
router.delete('/:projectId/members/:userId', loadProjectMembership, requireProjectRole('admin'), requireWritableProject, deleteMember);
router.delete('/:projectId', loadProjectMembership, requireProjectRole('admin'), requireWritableProject, archiveProject);

export default router;
