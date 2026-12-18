import { cosineSimilarity, tfidfVectors } from './duplicateDetection.js';
import Issue from '../models/Issue.js';

const severityWeights = { critical: 100, high: 75, medium: 50, low: 25 };

export function calculateRiskScore({ severity, similarIssuesLast30Days = 0, daysSinceSimilarResolution = null } = {}) {
  if (!Object.hasOwn(severityWeights, severity)) throw new TypeError('severity must be critical, high, medium, or low');
  if (!Number.isFinite(similarIssuesLast30Days) || similarIssuesLast30Days < 0) {
    throw new TypeError('similarIssuesLast30Days must be a non-negative number');
  }
  if (daysSinceSimilarResolution !== null && (!Number.isFinite(daysSinceSimilarResolution) || daysSinceSimilarResolution < 0)) {
    throw new TypeError('daysSinceSimilarResolution must be a non-negative number or null');
  }

  const factors = {
    severity: { value: severityWeights[severity], weight: 0.4 },
    frequency: { value: Math.min(100, similarIssuesLast30Days * 20), weight: 0.3 },
    recency: {
      value: daysSinceSimilarResolution === null ? (similarIssuesLast30Days ? 100 : 0) : Math.max(0, 100 - daysSinceSimilarResolution * 2),
      weight: 0.3,
    },
  };
  const score = Math.round(Object.values(factors).reduce((total, factor) => total + factor.value * factor.weight, 0));
  return {
    score: Math.max(0, Math.min(100, score)),
    category: score >= 75 ? 'critical' : score >= 50 ? 'high' : score >= 25 ? 'medium' : 'low',
    factors: Object.fromEntries(Object.entries(factors).map(([name, factor]) => [
      name, { ...factor, contribution: Math.round(factor.value * factor.weight) },
    ])),
  };
}

export async function withProjectRisk(project, rows) {
  if (!rows.length) return [];
  const history = await Issue.find({ project }).sort({ createdAt: -1 }).limit(200)
    .select('title description createdAt verification.verifiedAt').lean();
  const vectors = tfidfVectors(history);
  const day = 86400000;
  const now = Date.now();
  return rows.map(issue => {
    const index = history.findIndex(row => row._id.equals(issue._id));
    const matches = history.filter((other, i) => i !== index && (
      issue.title.toLowerCase() === other.title.toLowerCase() ||
      (index >= 0 && history.length > 10 && cosineSimilarity(vectors[index], vectors[i]) >= 0.75)
    ));
    const last = Math.max(0, ...matches.map(row => Number(row.verification?.verifiedAt || 0)));
    const risk = calculateRiskScore({
      severity: issue.severity,
      similarIssuesLast30Days: matches.filter(row => now - row.createdAt <= 30 * day).length,
      daysSinceSimilarResolution: last ? Math.max(0, Math.floor((now - last) / day)) : null,
    });
    return { ...issue, risk };
  });
}
