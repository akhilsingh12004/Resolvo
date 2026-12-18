import { STATUSES } from './issueActions.js';
export function RiskBadge({ risk }) {
  if (!risk) return <span className="risk-tag">Risk —</span>;
  return (
    <span className={`risk-tag risk-${risk.category}`} title={`Risk score ${risk.score}/100`}>
      Risk {risk.score}
    </span>
  );
}

export function StatusBadge({ status }) {
  const label = STATUSES.find((item) => item.key === status)?.label || status;
  return <span className={`status-badge status-${status}`}>{label}</span>;
}

export function SeverityBadge({ severity }) {
  return <span className={`severity-badge severity-${severity}`}>{severity}</span>;
}
