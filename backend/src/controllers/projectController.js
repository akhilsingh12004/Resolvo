import { addMember, createProject, listProjects, removeMember } from '../services/projectService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { success } from '../utils/response.js';

export const getProjects = asyncHandler(async (req, res) => {
  success(res, await listProjects(req.user.id));
});

export const postProject = asyncHandler(async (req, res) => {
  success(res, await createProject(req.user.id, req.body), 'Project created', 201);
});

export const postMember = asyncHandler(async (req, res) => {
  success(res, await addMember(req.project, req.body), 'Project member added');
});

export const deleteMember = asyncHandler(async (req, res) => {
  await removeMember(req.project, req.params.userId);
  success(res, null, 'Project member removed');
});
