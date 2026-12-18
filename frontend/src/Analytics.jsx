import { EmptyState } from './Shared.jsx';
import { STATUSES } from './issueActions.js';

export function Analytics({ activeProject, issues }) {
  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{activeProject?.name || 'PROJECT'}</p>
          <h1>Quality analytics</h1>
          <p className="muted">Live issue distribution for the selected project.</p>
        </div>
      </div>
      {issues.length ? (
        <div className="analytics-grid">
          <section className="panel analytics-panel">
            <h2>By severity</h2>
            {['critical', 'high', 'medium', 'low'].map((severity) => (
              <DistributionRow
                key={severity}
                label={severity}
                value={issues.filter((issue) => issue.severity === severity).length}
                total={issues.length}
                color={`bar-${severity}`}
              />
            ))}
          </section>
          <section className="panel analytics-panel">
            <h2>By status</h2>
            {STATUSES.map((status) => (
              <DistributionRow
                key={status.key}
                label={status.label}
                value={issues.filter((issue) => issue.status === status.key).length}
                total={issues.length}
                color={`bar-${status.key}`}
              />
            ))}
          </section>
          <section className="panel analytics-panel analytics-wide">
            <h2>Module hotspots</h2>
            {Object.entries(
              issues.reduce((counts, issue) => {
                const name = issue.module || 'Unspecified';
                counts[name] = (counts[name] || 0) + 1;
                return counts;
              }, {}),
            )
              .sort((left, right) => right[1] - left[1])
              .slice(0, 8)
              .map(([name, count]) => (
                <DistributionRow
                  key={name}
                  label={name}
                  value={count}
                  total={issues.length}
                  color="bar-module"
                />
              ))}
          </section>
        </div>
      ) : (
        <EmptyState
          title="Analytics need issue data"
          text="Create issues in this project to see live severity, workflow, and module breakdowns."
        />
      )}
      <p className="analytics-note">
        Counts reflect issues returned for this project. They are descriptive and do not guarantee product
        quality.
      </p>
    </section>
  );
}
export function Metric({ label, value, icon, foot, danger }) {
  return (
    <article className={`metric-card ${danger ? 'metric-danger' : ''}`}>
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{foot}</small>
    </article>
  );
}

function DistributionRow({ label, value, total, color }) {
  const width = total ? Math.max(value ? 2 : 0, (value / total) * 100) : 0;
  return (
    <div className="distribution-row">
      <div>
        <span>{label}</span>
        <b>{value}</b>
      </div>
      <div className="distribution-track">
        <i className={color} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
