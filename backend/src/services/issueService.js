import Project from '../models/Project.js';
import { evaluateQualityGates } from './qualityGateService.js';
import mongoose from 'mongoose';
import Issue from '../models/Issue.js';
import { AppError } from '../utils/error.js';
import { withProjectRisk } from './riskScoring.js';
import { findPotentialDuplicates } from './duplicateDetection.js';
import Release from '../models/Release.js';

const transitions = {
  open: ['in_progress', 'closed'],
  in_progress: ['ready_for_qa'],
  ready_for_qa: ['testing'],
  testing: ['resolved', 'in_progress'],
  resolved: ['closed', 'in_progress'],
  closed: [],
};

const activeStatuses = ['open', 'in_progress', 'ready_for_qa', 'testing'];

export function canTransition(from, to) {
  return transitions[from]?.includes(to) ?? false;
}

export async function listIssues(projectId, query = {}) {
  const filter = { project: projectId };
  if (query.status && typeof query.status === 'string' && Object.hasOwn(transitions, query.status)) filter.status = query.status;
  if (query.severity && ['critical', 'high', 'medium', 'low'].includes(query.severity)) filter.severity = query.severity;
  if (query.assignee && mongoose.isValidObjectId(query.assignee)) filter.assignee = query.assignee;
  if (query.search) {
    const term = String(query.search).trim().slice(0, 100);
    if (term) filter.$text = { $search: term };
  }
  const issues = await Issue.find(filter)
    .populate('reporter', 'name email')
    .populate('assignee', 'name email')
    .sort({ updatedAt: -1 })
    .limit(200)
    .lean();
  return withProjectRisk(projectId, issues);
}

export async function createIssue(project, user, input) {
  if (input.release && !project.members.some(member => member.role === 'admin' && member.user.id === user.id)) {
    throw new AppError('Only a project admin can link a release', 403, 'FORBIDDEN');
  }
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (!title || title.length > 200 || !description || description.length > 10000) {
    throw new AppError('A title (max 200 characters) and description (max 10000 characters) are required', 400, 'VALIDATION_ERROR');
  }
  const releaseId = input.release || null;
  if (releaseId && (!mongoose.isValidObjectId(releaseId) || !await Release.exists({ _id: releaseId, project: project._id }))) {
    throw new AppError('Release must belong to this project', 400, 'INVALID_RELEASE');
  }
  // Initialise existing projects once. Atomic increments reserve distinct keys even on concurrent writes.
  if (project.issueSequence == null) {
    const keys = await Issue.find({ project: project._id }).select('key').lean();
    const maximum = keys.reduce((max, row) => Math.max(max, Number(row.key.split('-').at(-1)) || 0), 0);
    await Project.updateOne({ _id: project._id, issueSequence: null }, { $set: { issueSequence: maximum } });
  }
  const counter = await Project.findByIdAndUpdate(project._id, { $inc: { issueSequence: 1 } }, { returnDocument: 'after' });
  const key = project._id.toString().slice(-5).toUpperCase() + '-' + counter.issueSequence;

  const existing = await Issue.find({ project: project._id })
    .sort({ createdAt: -1 })
    .limit(200)
    .select('key title description severity status')
    .lean();
  const potentialDuplicates = findPotentialDuplicates({ title, description }, existing)
    .map(({ issue, similarity, match }) => ({
      id: issue._id,
      key: issue.key,
      title: issue.title,
      similarity: Math.round(similarity * 100),
      match,
    }));

  const issue = await Issue.create({
    project: project._id,
    key,
    title,
    description,
    stepsToReproduce: input.stepsToReproduce || '',
    expectedResult: input.expectedResult || '',
    actualResult: input.actualResult || '',
    severity: input.severity || 'medium',
    priority: input.priority || 'p2',
    module: input.module || '',
    userImpact: input.userImpact || 'medium',
    reporter: user.id,
    release: releaseId,
    activity: [{ actor: user.id, action: 'created', note: 'Issue reported' }],
  });
  return { ...issue.toObject(), potentialDuplicates };
}

export async function transitionIssue(projectId, issueId, user, role, input) {
  if (!mongoose.isValidObjectId(issueId)) throw new AppError('Invalid issue id', 400, 'VALIDATION_ERROR');
  const issue = await Issue.findOne({ _id: issueId, project: projectId });
  if (!issue) throw new AppError('Issue not found', 404, 'NOT_FOUND');
  if (!canTransition(issue.status, input.status)) {
    throw new AppError(`Cannot transition issue from ${issue.status} to ${input.status}`, 400, 'INVALID_TRANSITION');
  }
  const previousStatus = issue.status;
  const updates = { status: input.status };
  if (issue.status === 'open' && input.status === 'closed') {
    if (role !== 'admin' || !['duplicate', 'wontfix'].includes(input.resolution)) {
      throw new AppError('Only a project admin can close an issue as duplicate or wontfix', 403, 'FORBIDDEN');
    }
    if (input.resolution === 'duplicate' && !input.duplicateOf) {
      throw new AppError('A duplicate issue must reference its original issue', 400, 'VALIDATION_ERROR');
    }
    if (input.duplicateOf && !mongoose.isValidObjectId(input.duplicateOf)) {
      throw new AppError('Invalid duplicate issue reference', 400, 'VALIDATION_ERROR');
    }
    if (input.duplicateOf && (input.resolution !== 'duplicate' || issue._id.equals(input.duplicateOf)
      || !await Issue.exists({ _id: input.duplicateOf, project: projectId }))) {
      throw new AppError('Select another issue in this project', 400, 'INVALID_DUPLICATE');
    }
    updates.resolution = input.resolution;
    updates.duplicateOf = input.duplicateOf || null;
  }
  if (input.status === 'in_progress') {
    const isReopening = ['testing', 'resolved'].includes(issue.status);
    const allowed = isReopening ? ['admin', 'qa_tester'] : ['admin', 'developer'];
    if (!allowed.includes(role) || (role === 'developer' && issue.assignee?.toString() !== user.id)) {
      throw new AppError(isReopening ? 'Only QA or an admin can reject a fix' : 'Only admins and developers can start work', 403, 'FORBIDDEN');
    }
  }
  if (input.status === 'ready_for_qa' && !(role === 'admin' || (role === 'developer' && issue.assignee?.toString() === user.id))) {
    throw new AppError('Only the assigned developer or project admin can submit a fix for QA', 403, 'FORBIDDEN');
  }
  if (['testing', 'resolved', 'closed'].includes(input.status) && !['admin', 'qa_tester'].includes(role)) {
    throw new AppError('QA approval is required for verification and closure', 403, 'FORBIDDEN');
  }
  if (input.status === 'ready_for_qa') {
    const fix = input.fixDescription;
    if (typeof fix !== 'string' || !fix.trim() || fix.length > 3000) {
      throw new AppError('Describe the fix before requesting QA', 400, 'FIX_REQUIRED');
    }
    updates.fixedBy = user.id;
    updates.fixDescription = fix.trim();
  }
  const rejected = input.status === 'in_progress' && previousStatus !== 'open';
  const closing = input.status === 'closed' && previousStatus === 'resolved';
  const approving = input.status === 'resolved';
  if (input.verification && !approving && !rejected) {
    throw new AppError('Unexpected verification data', 400, 'INVALID_REQUEST');
  }
  let verificationAttempt;
  if (approving || closing || rejected) {
    const evidence = closing ? issue.verification : input.verification;
    const gates = evaluateQualityGates(evidence || {}, {
      developerId: issue.fixedBy?.toString(), approverId: user.id,
    });
    if (!rejected && (gates.selfApproval || issue.assignee?.toString() === user.id)) {
      throw new AppError('A separate reviewer must approve the fix', 403, 'SELF_APPROVAL');
    }
    if (!rejected && (!issue.fixedBy || !issue.fixDescription || !gates.passed ||
      (closing && (!evidence?.verifiedBy || issue.fixedBy.equals(evidence.verifiedBy))))) {
      throw new AppError('Complete all QA checks with an independent reviewer', 400, 'QUALITY_GATE_FAILED');
    }
    if (!closing) {
      const comment = typeof evidence?.comment === 'string' ? evidence.comment.trim().slice(0, 3000) : '';
      if (rejected && !comment) throw new AppError('Explain why the fix failed', 400, 'NOTES_REQUIRED');
      verificationAttempt = { ...gates.checks, comment };
      updates.verification = rejected ? null : { ...verificationAttempt, verifiedBy: user.id, verifiedAt: new Date() };
    }
    if (closing) updates.resolution = 'fixed';
    if (rejected) {
      updates.reopenCount = issue.reopenCount + 1;
      updates.fixedBy = null;
      updates.fixDescription = '';
    }
  }
  const push = {
    activity: {
      actor: user.id,
      action: 'status_changed',
      fromStatus: previousStatus,
      toStatus: input.status,
      note: String(updates.fixDescription || verificationAttempt?.comment || input.note || '').slice(0, 500),
    },
  };
  if (verificationAttempt) {
    const verification = verificationAttempt;
    push.verificationHistory = {
      verifier: user.id,
      testCaseCreated: verification.testCaseCreated,
      testPassed: verification.testPassed,
      regressionPassed: verification.regressionPassed,
      documentationUpdated: verification.documentationUpdated,
      comment: verification.comment,
      passed: approving,
    };
  }
  const updated = await Issue.findOneAndUpdate(
    { _id: issue._id, project: projectId, status: previousStatus, updatedAt: issue.updatedAt },
    { $set: updates, $push: push },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError('Issue changed while you were updating it; refresh and try again', 409, 'CONCURRENT_UPDATE');
  return updated;
}

export async function updateIssue(project, issueId, user, role, input) {
  if (!mongoose.isValidObjectId(issueId)) throw new AppError('Invalid issue id', 400, 'VALIDATION_ERROR');
  const issue = await Issue.findOne({ _id: issueId, project: project._id });
  if (!issue) throw new AppError('Issue not found', 404, 'NOT_FOUND');
  if (!['admin', 'developer'].includes(role)
    || (role === 'developer' && issue.reporter.toString() !== user.id && issue.assignee?.toString() !== user.id)) {
    throw new AppError('You cannot edit this issue', 403, 'FORBIDDEN');
  }

  if ('status' in input || 'verification' in input || !['open', 'in_progress'].includes(issue.status)) {
    throw new AppError('Edit issue details only before QA. Use status actions for transitions.', 400, 'INVALID_REQUEST');
  }
  const updates = {};
  for (const field of ['title', 'description', 'stepsToReproduce', 'expectedResult', 'actualResult', 'module', 'userImpact', 'severity', 'priority']) {
    if (field in input) updates[field] = input[field];
  }
  if ('release' in input) {
    if (role !== 'admin') throw new AppError('Only a project admin can associate an issue to a release', 403, 'FORBIDDEN');
    const releaseId = input.release || null;
    if (releaseId && (!mongoose.isValidObjectId(releaseId) || !await Release.exists({ _id: releaseId, project: project._id }))) {
      throw new AppError('Release must belong to this project', 400, 'INVALID_RELEASE');
    }
    updates.release = releaseId;
  }
  if ('assignee' in input) {
    if (role !== 'admin') throw new AppError('Only a project admin can assign issues', 403, 'FORBIDDEN');
    const memberId = input.assignee || null;
    if (memberId && !project.members.some((member) => member.role === 'developer' && (member.user?._id || member.user).toString() === memberId)) {
      throw new AppError('Assignee must be a developer of this project', 400, 'INVALID_ASSIGNEE');
    }
    updates.assignee = memberId;
  }
  const allowed = {
    severity: ['critical', 'high', 'medium', 'low'],
    priority: ['p1', 'p2', 'p3', 'p4'],
    userImpact: ['critical', 'high', 'medium', 'low'],
  };
  for (const [field, values] of Object.entries(allowed)) {
    if (field in updates && !values.includes(updates[field])) {
      throw new AppError(`Invalid ${field}`, 400, 'VALIDATION_ERROR');
    }
  }
  if (typeof updates.title === 'string') updates.title = updates.title.trim();
  if (typeof updates.description === 'string') updates.description = updates.description.trim();
  const updated = await Issue.findOneAndUpdate(
    { _id: issue._id, project: project._id, updatedAt: issue.updatedAt },
    {
      $set: updates,
      $push: { activity: { actor: user.id, action: 'updated', note: 'Issue details changed' } },
    },
    { returnDocument: 'after', runValidators: true },
  ).populate('assignee', 'name email');
  if (!updated) throw new AppError('Issue changed while you were updating it; refresh and try again', 409, 'CONCURRENT_UPDATE');
  return updated;
}

export async function addIssueComment(projectId, issueId, userId, body) {
  if (!mongoose.isValidObjectId(issueId)) throw new AppError('Invalid issue id', 400, 'VALIDATION_ERROR');
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text || text.length > 3000) throw new AppError('Comment is required and must be at most 3000 characters', 400, 'VALIDATION_ERROR');
  const issue = await Issue.findOneAndUpdate(
    { _id: issueId, project: projectId },
    {
      $push: {
        comments: { author: userId, body: text },
        activity: { actor: userId, action: 'commented', note: text.slice(0, 500) },
      },
    },
    { returnDocument: 'after' },
  );
  if (!issue) throw new AppError('Issue not found', 404, 'NOT_FOUND');
  return issue;
}

export function getActiveIssueStatuses() {
  return activeStatuses;
}

export async function getIssueDetails(projectId, issueId) {
  const issue = await Issue.findOne({ _id: issueId, project: projectId })
    .populate('reporter', 'name email')
    .populate('assignee', 'name email')
    .populate('comments.author', 'name email')
    .populate('activity.actor', 'name email')
    .populate('verificationHistory.verifier', 'name email')
    .lean();
  if (!issue) throw new AppError('Issue not found', 404, 'NOT_FOUND');
  return (await withProjectRisk(projectId, [issue]))[0];
}
