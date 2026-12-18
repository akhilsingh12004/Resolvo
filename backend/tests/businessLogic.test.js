import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canTransition } from '../src/services/issueService.js';
import { findPotentialDuplicates, preprocess } from '../src/services/duplicateDetection.js';
import { calculateRiskScore } from '../src/services/riskScoring.js';
import { evaluateQualityGates } from '../src/services/qualityGateService.js';
import { calculateReleaseReadiness } from '../src/services/releaseReadiness.js';

describe('issue lifecycle', () => {
  it('allows only documented state changes', () => {
    assert.equal(canTransition('open', 'in_progress'), true);
    assert.equal(canTransition('open', 'resolved'), false);
    assert.equal(canTransition('closed', 'open'), false);
  });
});

describe('duplicate detection', () => {
  it('normalizes punctuation and case', () => {
    assert.deepEqual(preprocess('Login FAILS!'), ['login', 'fails']);
  });

  it('identifies exact title matches and handles missing input', () => {
    const candidate = { title: 'Login fails', description: 'Failure in login flow' };
    assert.equal(findPotentialDuplicates(candidate, [{ title: 'Login fails' }])[0].similarity, 1);
    assert.deepEqual(findPotentialDuplicates({ title: '' }, [{ title: 'x' }]), []);
  });

  it('does not claim text similarity before project history is sufficient', () => {
    assert.deepEqual(findPotentialDuplicates(
      { title: 'different', description: 'words describing an identical issue' },
      Array.from({ length: 9 }, (_, index) => ({ title: `Issue ${index}`, description: 'words describing an identical issue' })),
    ), []);
  });

  it('ranks a close report highly within a project with sufficient history', () => {
    const candidate = {
      title: 'Login password reset fails after session expires',
      description: 'Users cannot reset password because session expires before verification email arrives',
    };
    const similar = {
      key: 'APP-1',
      title: 'Login password reset fails after session timeout',
      description: 'Users cannot reset password because session times out before verification email arrives',
    };
    const unrelated = Array.from({ length: 9 }, (_, index) => ({
      key: `APP-${index + 2}`,
      title: `Cache worker crashes during background compaction ${index}`,
      description: `Storage engine repeatedly fails to compact archived records under concurrent load ${index}`,
    }));

    const matches = findPotentialDuplicates(candidate, [similar, ...unrelated]);
    assert.equal(matches[0].issue.key, 'APP-1');
    assert.ok(matches[0].similarity >= 0.75);
  });
});

describe('risk scoring', () => {
  it('returns a bounded score with explainable factor contributions', () => {
    const result = calculateRiskScore({ severity: 'critical', similarIssuesLast30Days: 5, daysSinceSimilarResolution: 0 });
    assert.equal(result.score, 100);
    assert.equal(result.category, 'critical');
    assert.equal(result.factors.severity.contribution, 40);
  });

  it('uses only severity when historical values contribute no additional risk', () => {
    const result = calculateRiskScore({ severity: 'low', similarIssuesLast30Days: 0, daysSinceSimilarResolution: 100 });
    assert.equal(result.score, 10);
    assert.throws(() => calculateRiskScore({ severity: 'invalid' }), TypeError);
  });
});

describe('QA quality gates', () => {
  it('requires every mandatory check and independent approval', () => {
    const passing = { testCaseCreated: true, testPassed: true, regressionPassed: true, documentationUpdated: true };
    assert.equal(evaluateQualityGates(passing, { developerId: 'dev', approverId: 'qa' }).passed, true);
    assert.equal(evaluateQualityGates(passing, { developerId: 'dev', approverId: 'dev' }).selfApproval, true);
    assert.deepEqual(evaluateQualityGates({}).pending.length, 4);
  });
});

describe('release readiness', () => {
  it('keeps releases with no evidence indeterminate', () => {
    assert.equal(calculateReleaseReadiness().status, 'insufficient_data');
    assert.equal(calculateReleaseReadiness().score, null);
  });

  it('blocks a release with a critical unresolved issue regardless of score', () => {
    const result = calculateReleaseReadiness({
      coverage: 100,
      issues: [{ status: 'open', severity: 'critical' }],
    });
    assert.equal(result.status, 'blocked');
    assert.equal(result.score, null);
    assert.ok(result.blockers.includes('Unresolved critical issues'));
  });
});

describe('release evidence and boundaries', () => {
  const fix = {
    status: 'closed', severity: 'medium', fixedBy: 'dev', fixDescription: 'Correct validation',
    verification: {
      verifiedAt: new Date(), verifiedBy: 'qa', testCaseCreated: true, testPassed: true,
      regressionPassed: true, documentationUpdated: true,
    },
    verificationHistory: [{ passed: false }, { passed: true }],
  };
  it('requires independent QA evidence and explicit CI', () => {
    assert.equal(calculateReleaseReadiness({ issues: [fix], coverage: 95 }).status, 'insufficient_data');
    assert.equal(calculateReleaseReadiness({ issues: [{ ...fix, fixedBy: 'qa' }], coverage: 95, ciPassed: true }).status, 'blocked');
    assert.equal(calculateReleaseReadiness().breakdown.gatesPassed, false);
  });
  it('blocks a high-risk issue even with a score above 80', () => {
    const draft = { key: 'X-1', status: 'open', severity: 'medium', risk: { score: 70 } };
    const result = calculateReleaseReadiness({ issues: [fix, draft], coverage: 100, ciPassed: true });
    assert.equal(result.score, 98);
    assert.equal(result.status, 'blocked');
    assert.equal(result.blockingIssues[0].key, 'X-1');
    assert.equal(result.breakdown.qaPassRate, 50);
    assert.equal(result.breakdown.resolutionRate, 50);
  });
  it('uses severity alone for first reports and caps repeated reports', () => {
    assert.equal(calculateRiskScore({ severity: 'low' }).score, 10);
    assert.equal(calculateRiskScore({ severity: 'critical', similarIssuesLast30Days: 500 }).score, 100);
  });
});
