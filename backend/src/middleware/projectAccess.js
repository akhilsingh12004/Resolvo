import Project from '../models/Project.js';
import { AppError } from '../utils/error.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const loadProjectMembership = asyncHandler(async (req, _res, next) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    'members.user': req.user.id,
  }).populate('members.user', 'name email');
  if (!project) throw new AppError('Project not found', 404, 'NOT_FOUND');

  req.project = project;
  req.membership = project.members.find((member) => member.user.id === req.user.id);
  next();
});

export function requireProjectRole(...roles) {
  return (req, _res, next) => {
    if (!req.membership || !roles.includes(req.membership.role)) {
      return next(new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN'));
    }
    return next();
  };
}

export function requireWritableProject(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.project.status !== 'archived') {
    return next();
  }
  return next(new AppError('Archived projects are read-only; reactivate the project to make changes', 409, 'PROJECT_ARCHIVED'));
}
