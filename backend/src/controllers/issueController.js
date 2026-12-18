import { addIssueComment, createIssue, getIssueDetails, listIssues, transitionIssue, updateIssue } from '../services/issueService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { success } from '../utils/response.js';

export const getIssues = asyncHandler(async (req, res) => {
  success(res, await listIssues(req.project.id, req.query));
});

export const postIssue = asyncHandler(async (req, res) => {
  success(res, await createIssue(req.project, req.user, req.body), 'Issue created', 201);
});

export const patchIssueStatus = asyncHandler(async (req, res) => {
  success(res, await transitionIssue(
    req.project.id,
    req.params.issueId,
    req.user,
    req.membership.role,
    req.body,
  ), 'Issue updated');
});

export const patchIssue = asyncHandler(async (req, res) => {
  const updated = await updateIssue(req.project, req.params.issueId, req.user, req.membership.role, req.body);
  success(res, updated, 'Issue updated');
});

export const postIssueComment = asyncHandler(async (req, res) => {
  const issue = await addIssueComment(req.project.id, req.params.issueId, req.user.id, req.body.body);
  success(res, issue, 'Comment added', 201);
});

export const getIssue = asyncHandler(async (req, res) => {
  success(res, await getIssueDetails(req.project.id, req.params.issueId));
});
