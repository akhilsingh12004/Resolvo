import { Router } from 'express';
import { getReleaseScore, getReleases, patchRelease, postRelease } from '../controllers/releaseController.js';
import { loadProjectMembership, requireProjectRole, requireWritableProject } from '../middleware/projectAccess.js';

const router = Router({ mergeParams: true });
router.use(loadProjectMembership);
router.use(requireWritableProject);
router.get('/', getReleases);
router.post('/', requireProjectRole('admin'), postRelease);
router.patch('/:releaseId', requireProjectRole('admin'), patchRelease);
router.get('/:releaseId/readiness', getReleaseScore);

export default router;
