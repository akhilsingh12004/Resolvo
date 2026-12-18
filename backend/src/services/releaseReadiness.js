import { evaluateQualityGates } from './qualityGateService.js';

const weights = { critical: 10, high: 5, medium: 2, low: 1 };
const rate = (count, total) => total ? Math.round(100 * count / total) : null;

function verified(issue) {
  const proof = issue.verification;
  return Boolean(issue.fixedBy && issue.fixDescription && proof?.verifiedAt && proof.verifiedBy &&
    evaluateQualityGates(proof, {
      developerId: String(issue.fixedBy), approverId: String(proof.verifiedBy),
    }).passed);
}

export function calculateReleaseReadiness({ issues = [], coverage = null, ciPassed = null } = {}) {
  if (coverage !== null && (!Number.isFinite(coverage) || coverage < 0 || coverage > 100)) {
    throw new TypeError('coverage must be a number between 0 and 100 or null');
  }
  const unresolved = issues.filter(issue => issue.status !== 'closed');
  const blockers = new Set();
  const blockingIssues = [];
  const fixes = issues.filter(issue => ['resolved', 'closed'].includes(issue.status)
    && !['duplicate', 'wontfix'].includes(issue.resolution));
  const incomplete = fixes.filter(issue => !verified(issue));
  for (const issue of issues) {
    const reasons = [];
    if (issue.status !== 'closed') {
      if (issue.severity === 'critical') reasons.push('Unresolved critical issues');
      if (issue.risk?.score >= 70) reasons.push('Unresolved issues with risk of 70 or higher');
      if (issue.severity === 'high' && issue.status === 'open' && Date.now() - new Date(issue.createdAt) > 7 * 86400000) {
        reasons.push('High-severity issues open for more than seven days');
      }
    }
    if (incomplete.includes(issue)) reasons.push('Incomplete QA verification');
    if (issue.status === 'in_progress' && issue.verificationHistory?.at(-1)?.passed === false) {
      reasons.push('Rejected fixes awaiting resubmission');
    }
    if (reasons.length) {
      reasons.forEach(reason => blockers.add(reason));
      blockingIssues.push({ key: issue.key, title: issue.title, reasons });
    }
  }
  if (coverage !== null && coverage < 50) blockers.add('Code coverage is below 50%');
  if (ciPassed === false) blockers.add('Release CI pipeline has failed');

  const attempts = issues.flatMap(issue => issue.verificationHistory || []);
  const resolutionRate = rate(issues.length - unresolved.length, issues.length);
  const qaPassRate = rate(attempts.filter(check => check.passed === true).length, attempts.length);
  const penalty = Math.min(100, unresolved.reduce((sum, issue) => sum + weights[issue.severity], 0));
  const coverageFactor = coverage === null ? null : Math.max(0.5, coverage / 100);
  const qaEvidenceAvailable = fixes.some(verified);
  const missing = [];
  if (!issues.length) missing.push('linked issues');
  if (!qaEvidenceAvailable || qaPassRate === null) missing.push('verified fix and QA history');
  if (coverage === null) missing.push('coverage');
  if (typeof ciPassed !== 'boolean') missing.push('CI result');
  const score = missing.length ? null : Math.round((100 - penalty) * coverageFactor * (incomplete.length ? 0 : 1));
  const status = blockers.size ? 'blocked' : missing.length ? 'insufficient_data'
    : score >= 80 ? 'ready' : score >= 60 ? 'conditional' : 'not_ready';
  return {
    score, status, blockers: [...blockers], blockingIssues, missing,
    breakdown: { issuePenalty: penalty, coverageFactor, gatesPassed: qaEvidenceAvailable && !incomplete.length, resolutionRate, qaPassRate },
    issueCount: issues.length, unresolvedCount: unresolved.length, qaEvidenceAvailable,
  };
}
