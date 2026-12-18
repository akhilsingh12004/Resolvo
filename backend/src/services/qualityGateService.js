const mandatoryChecks = ['testCaseCreated', 'testPassed', 'regressionPassed', 'documentationUpdated'];

export function evaluateQualityGates(verification = {}, { developerId, approverId } = {}) {
  const checks = Object.fromEntries(mandatoryChecks.map((key) => [key, verification[key] === true]));
  const pending = Object.keys(checks).filter((key) => !checks[key]);
  const selfApproval = Boolean(developerId && approverId && developerId === approverId);
  return {
    passed: pending.length === 0 && !selfApproval,
    checks,
    pending,
    selfApproval,
  };
}
