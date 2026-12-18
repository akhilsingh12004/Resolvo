import { createRelease, getReleaseReadiness, listReleases, updateRelease } from '../services/releaseService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { success } from '../utils/response.js';

export const getReleases = asyncHandler(async (req, res) => {
  success(res, await listReleases(req.project.id));
});

export const postRelease = asyncHandler(async (req, res) => {
  success(res, await createRelease(req.project.id, req.user.id, req.body), 'Release created', 201);
});

export const getReleaseScore = asyncHandler(async (req, res) => {
  success(res, await getReleaseReadiness(req.project.id, req.params.releaseId));
});

export const patchRelease = asyncHandler(async (req, res) => {
  success(res, await updateRelease(req.project.id, req.params.releaseId, req.body), 'Release updated');
});
