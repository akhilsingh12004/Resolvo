import { withProjectRisk } from './riskScoring.js';
import mongoose from 'mongoose';
import Release from '../models/Release.js';
import Issue from '../models/Issue.js';
import { calculateReleaseReadiness } from './releaseReadiness.js';
import { AppError } from '../utils/error.js';

function parseCoverage(value) {
  if (value == null || value === '') return null;
  if ((typeof value !== 'number' && typeof value !== 'string') || !String(value).trim()
    || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100) {
    throw new AppError('Coverage must be between 0 and 100', 400, 'VALIDATION_ERROR');
  }
  return Number(value);
}

function ciResult(value) {
  if (value == null || typeof value === 'boolean') return value ?? null;
  throw new AppError('CI result must be true, false or null', 400, 'VALIDATION_ERROR');
}

export async function listReleases(projectId) {
  return Release.find({ project: projectId }).sort({ targetDate: 1, createdAt: -1 }).lean();
}

export async function createRelease(projectId, userId, input) {
  const version = typeof input.version === 'string' ? input.version.trim() : '';
  if (!version || version.length > 40 || !/^[0-9A-Za-z][0-9A-Za-z.+-]*$/.test(version)) {
    throw new AppError('Enter a valid release version', 400, 'VALIDATION_ERROR');
  }
  const targetDate = input.targetDate ? new Date(input.targetDate) : null;
  if (targetDate && Number.isNaN(targetDate.getTime())) {
    throw new AppError('Target date is invalid', 400, 'VALIDATION_ERROR');
  }
  const coverage = parseCoverage(input.coverage);
  return Release.create({
    project: projectId,
    createdBy: userId,
    version,
    description: String(input.description || '').trim().slice(0, 3000),
    targetDate,
    coverage,
    ciPassed: ciResult(input.ciPassed),
  });
}

export async function updateRelease(projectId, releaseId, input) {
  if (!mongoose.isValidObjectId(releaseId)) throw new AppError('Invalid release id', 400, 'VALIDATION_ERROR');
  const release = await Release.findOne({ _id: releaseId, project: projectId });
  if (!release) throw new AppError('Release not found', 404, 'NOT_FOUND');
  const updates = {};
  if ('description' in input) updates.description = String(input.description || '').trim().slice(0, 3000);
  if ('ciPassed' in input) updates.ciPassed = ciResult(input.ciPassed);
  if ('coverage' in input) updates.coverage = parseCoverage(input.coverage);
  if ('targetDate' in input) {
    const targetDate = input.targetDate ? new Date(input.targetDate) : null;
    if (targetDate && Number.isNaN(targetDate.getTime())) throw new AppError('Target date is invalid', 400, 'VALIDATION_ERROR');
    updates.targetDate = targetDate;
  }
  const updated = await Release.findOneAndUpdate(
    { _id: release._id, project: projectId, updatedAt: release.updatedAt },
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError('Release changed while you were updating it; refresh and try again', 409, 'CONCURRENT_UPDATE');
  return updated;
}

export async function getReleaseReadiness(projectId, releaseId) {
  if (!mongoose.isValidObjectId(releaseId)) throw new AppError('Invalid release id', 400, 'VALIDATION_ERROR');
  const release = await Release.findOne({ _id: releaseId, project: projectId }).lean();
  if (!release) throw new AppError('Release not found', 404, 'NOT_FOUND');
  const issues = await Issue.find({ project: projectId, release: releaseId })
    .select('key title severity status resolution createdAt verification verificationHistory fixedBy fixDescription')
    .lean();
  return {
    release,
    readiness: calculateReleaseReadiness({
      issues: await withProjectRisk(projectId, issues),
      coverage: release.coverage,
      ciPassed: release.ciPassed,
    }),
  };
}
