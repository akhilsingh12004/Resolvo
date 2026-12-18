import { addMember, createProject, listProjects, removeMember, updateProject } from '../services/projectService.js';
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

export function getProject(req, res) {
  success(res, req.project);
}

export function getTeam(req, res) {
  success(res, {
    members: req.project.members.map(({ user, role }) => ({
      user: { id: user.id, name: user.name, email: user.email },
      role,
    })),
  });
}

export const patchProject = asyncHandler(async (req, res) => {
  await updateProject(req.project, req.body);
  success(res, req.project, 'Project updated');
});

export const archiveProject = asyncHandler(async (req, res) => {
  await updateProject(req.project, { status: 'archived' });
  success(res, null, 'Project archived');
});
