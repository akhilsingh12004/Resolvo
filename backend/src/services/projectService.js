import mongoose from 'mongoose';
import Project from '../models/Project.js';
import User from '../models/User.js';
import Issue from '../models/Issue.js';
import { AppError } from '../utils/error.js';

export async function listProjects(userId) {
  const projects = await Project.find({ 'members.user': userId }).sort({ updatedAt: -1 }).lean();
  const projectIds = projects.map((project) => project._id);
  const counts = await Issue.aggregate([
    { $match: { project: { $in: projectIds } } },
    { $group: { _id: '$project', total: { $sum: 1 }, open: { $sum: { $cond: [{ $in: ['$status', ['open', 'in_progress', 'ready_for_qa', 'testing']] }, 1, 0] } } } },
  ]);
  const countByProject = new Map(counts.map((count) => [count._id.toString(), count]));
  return projects.map((project) => ({
    ...project,
    statistics: countByProject.get(project._id.toString()) || { total: 0, open: 0 },
  }));
}

export async function createProject(userId, input) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (!name || name.length > 200) {
    throw new AppError('Project name is required and must be at most 200 characters', 400, 'VALIDATION_ERROR');
  }
  return Project.create({
    name,
    description,
    modules: Array.isArray(input.modules) ? input.modules.map((name) => String(name).trim()).filter(Boolean).slice(0, 30) : [],
    createdBy: userId,
    members: [{ user: userId, role: 'admin' }],
  });
}

export async function addMember(project, input) {
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const user = await User.findOne({ email });
  if (!user) throw new AppError('Registered user not found', 404, 'USER_NOT_FOUND');
  if (!['admin', 'developer', 'qa_tester'].includes(input.role)) {
    throw new AppError('Choose a valid project role', 400, 'VALIDATION_ERROR');
  }
  const updated = await Project.findOneAndUpdate(
    { _id: project._id, 'members.user': { $ne: user._id } },
    { $push: { members: { user: user._id, role: input.role } } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError('User is already a project member', 409, 'MEMBER_EXISTS');
  return updated;
}

export async function removeMember(project, memberId) {
  if (!mongoose.isValidObjectId(memberId)) throw new AppError('Invalid member id', 400, 'VALIDATION_ERROR');
  if (project.createdBy.equals(memberId)) {
    throw new AppError('The project owner cannot be removed', 400, 'OWNER_REQUIRED');
  }
  const existingLength = project.members.length;
  project.members = project.members.filter((member) => (member.user?._id || member.user).toString() !== memberId.toLowerCase());
  if (existingLength === project.members.length) throw new AppError('Member not found', 404, 'NOT_FOUND');
  await project.save();
}

export function serializeMember(member) {
  return { user: member.user.toString(), role: member.role };
}

export async function updateProject(project, input) {
  if (project.status === 'archived'
    && (input.status !== 'active' || Object.keys(input).length !== 1)) {
    throw new AppError('Reactivate the project before changing its details', 409, 'PROJECT_ARCHIVED');
  }
  const allowed = ['name', 'description', 'modules', 'status'];
  for (const key of allowed) {
    if (key in input) project[key] = input[key];
  }
  await project.save();
}
