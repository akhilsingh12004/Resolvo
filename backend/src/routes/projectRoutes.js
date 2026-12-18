import { Router } from 'express';
import { deleteMember, getProjects, postMember, postProject } from '../controllers/projectController.js';
import { requireAuth } from '../middleware/auth.js';
import { loadProjectMembership, requireProjectRole, requireWritableProject } from '../middleware/projectAccess.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { success } from '../utils/response.js';
import { AppError } from '../utils/error.js';

import issueRoutes from './issueRoutes.js';
import releaseRoutes from './releaseRoutes.js';

const router = Router();
router.use(requireAuth);
router.use('/:projectId/issues', issueRoutes);
router.use('/:projectId/releases', releaseRoutes);
router.get('/', getProjects);
router.post('/', postProject);
router.get('/:projectId', loadProjectMembership, (req, res) => success(res, req.project));
router.get('/:projectId/team', loadProjectMembership, (req, res) => {
  success(res, {
    members: req.project.members.map((member) => ({
      user: { id: member.user.id, name: member.user.name, email: member.user.email },
      role: member.role,
    })),
  });
});
router.patch('/:projectId', loadProjectMembership, requireProjectRole('admin'), asyncHandler(async (req, res) => {
  if (req.project.status === 'archived'
    && (req.body.status !== 'active' || Object.keys(req.body).length !== 1)) {
    throw new AppError('Reactivate the project before changing its details', 409, 'PROJECT_ARCHIVED');
  }
  const allowed = ['name', 'description', 'modules', 'status'];
  for (const key of allowed) {
    if (key in req.body) req.project[key] = req.body[key];
  }
  await req.project.save();
  success(res, req.project, 'Project updated');
}));
router.post('/:projectId/members', loadProjectMembership, requireProjectRole('admin'), requireWritableProject, postMember);
router.delete('/:projectId/members/:userId', loadProjectMembership, requireProjectRole('admin'), requireWritableProject, deleteMember);
router.delete('/:projectId', loadProjectMembership, requireProjectRole('admin'), requireWritableProject, asyncHandler(async (req, res) => {
  req.project.status = 'archived';
  await req.project.save();
  success(res, null, 'Project archived');
}));

export default router;
