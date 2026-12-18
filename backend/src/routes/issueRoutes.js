import { Router } from 'express';
import { getIssues, patchIssue, patchIssueStatus, postIssue, postIssueComment } from '../controllers/issueController.js';
import { loadProjectMembership, requireProjectRole, requireWritableProject } from '../middleware/projectAccess.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { success } from '../utils/response.js';
import Issue from '../models/Issue.js';
import { AppError } from '../utils/error.js';

import { withProjectRisk } from '../services/riskScoring.js';

const router = Router({ mergeParams: true });
router.use(loadProjectMembership);
router.use(requireWritableProject);
router.get('/', getIssues);
router.post('/', requireProjectRole('admin', 'developer'), postIssue);
router.get('/:issueId', asyncHandler(async (req, res) => {
  const issue = await Issue.findOne({ _id: req.params.issueId, project: req.project.id })
    .populate('reporter', 'name email')
    .populate('assignee', 'name email')
    .populate('comments.author', 'name email')
    .populate('activity.actor', 'name email')
    .populate('verificationHistory.verifier', 'name email')
    .lean();
  if (!issue) throw new AppError('Issue not found', 404, 'NOT_FOUND');
  success(res, (await withProjectRisk(req.project.id, [issue]))[0]);
}));
router.patch('/:issueId', patchIssue);
router.patch('/:issueId/status', patchIssueStatus);
router.post('/:issueId/comments', postIssueComment);

export default router;
