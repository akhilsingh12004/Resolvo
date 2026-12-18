import { Router } from 'express';
import { getIssue, getIssues, patchIssue, patchIssueStatus, postIssue, postIssueComment } from '../controllers/issueController.js';
import { loadProjectMembership, requireProjectRole, requireWritableProject } from '../middleware/projectAccess.js';

const router = Router({ mergeParams: true });
router.use(loadProjectMembership);
router.use(requireWritableProject);
router.get('/', getIssues);
router.post('/', requireProjectRole('admin', 'developer'), postIssue);
router.get('/:issueId', getIssue);
router.patch('/:issueId', patchIssue);
router.patch('/:issueId/status', patchIssueStatus);
router.post('/:issueId/comments', postIssueComment);

export default router;
