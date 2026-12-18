import { EmptyState } from './Shared.jsx';
import { RiskBadge, SeverityBadge, StatusBadge } from './IssueBadges.jsx';
import { STATUSES, destinations } from './issueActions.js';

export function IssuePage({
  page,
  project,
  issues,
  loading,
  filters,
  access,
  onStatus,
  onOpen,
  reportButton,
}) {
  const mine = page === 'My issues';
  const board = page === 'Board';
  const title = board ? 'Issue board' : mine ? 'My assigned issues' : 'Issues';
  const description = board
    ? 'Move issues through the documented workflow.'
    : mine
      ? 'Issues currently assigned to your account.'
      : 'Triage, assign, and follow each issue through verification.';
  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{project?.name || 'PROJECT'}</p>
          <h1>{title}</h1>
          <p className="muted">{description}</p>
        </div>
        {!mine && reportButton}
      </div>
      <Toolbar {...filters} />
      {loading ? (
        <p role="status">Loading issues…</p>
      ) : board ? (
        <Board issues={issues} access={access} onStatus={onStatus} onOpen={onOpen} />
      ) : (
        <section className="panel">
          <IssueTable issues={issues} access={access} onStatus={onStatus} onOpen={onOpen} />
        </section>
      )}
    </section>
  );
}

function Board({ issues, access, onStatus, onOpen }) {
  return (
    <div className="kanban-board">
      {STATUSES.map((status) => {
        const columnIssues = issues.filter((issue) => issue.status === status.key);
        return (
          <section
            className="kanban-column"
            key={status.key}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const row = issues.find((issue) => issue._id === event.dataTransfer.getData('text/plain'));
              if (row && row.status !== status.key) onStatus(row, status.key);
            }}
          >
            <div className="column-heading">
              <span>{status.label}</span>
              <span className="column-count">{columnIssues.length}</span>
            </div>
            {columnIssues.map((issue) => (
              <IssueCard key={issue._id} issue={issue} onStatus={onStatus} access={access} onOpen={onOpen} />
            ))}
            {!columnIssues.length && <p className="column-empty">No issues</p>}
          </section>
        );
      })}
    </div>
  );
}

function Toolbar({ sort, setSort, search, setSearch, severity, setSeverity }) {
  return (
    <div className="toolbar">
      <select aria-label="Sort issues" value={sort} onChange={(event) => setSort(event.target.value)}>
        <option value="updated">Recently updated</option>
        <option value="risk">Highest risk</option>
        <option value="priority">Priority</option>
      </select>
      <label className="search-field">
        <span>⌕</span>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search issues..."
        />
      </label>
      <select
        aria-label="Filter by severity"
        value={severity}
        onChange={(event) => setSeverity(event.target.value)}
      >
        <option value="all">All severities</option>
        <option value="critical">Critical</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>
    </div>
  );
}

export function IssueTable({ issues, onStatus, access, onOpen }) {
  if (!issues.length)
    return (
      <EmptyState
        title="No issues match"
        text="Try changing your search or filters, or report a new issue."
      />
    );
  return (
    <div className="table-scroll">
      <table className="issue-table">
        <thead>
          <tr>
            <th>Issue</th>
            <th>Status</th>
            <th>Severity</th>
            <th>Risk</th>
            <th>Assignee</th>
            <th>Updated</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue._id}>
              <td>
                <button className="issue-title" onClick={() => onOpen?.(issue)}>
                  <span className="issue-key">{issue.key}</span>
                  <b>{issue.title}</b>
                </button>
                {issue.module && <small className="table-subtitle">{issue.module}</small>}
              </td>
              <td>
                <StatusBadge status={issue.status} />
              </td>
              <td>
                <SeverityBadge severity={issue.severity} />
              </td>
              <td>
                <RiskBadge risk={issue.risk} />
              </td>
              <td>{issue.assignee?.name || <span className="muted">Unassigned</span>}</td>
              <td>{new Date(issue.updatedAt).toLocaleDateString()}</td>
              <td>{onStatus && <StatusAction issue={issue} onStatus={onStatus} access={access} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusAction({ issue, access, onStatus }) {
  return destinations(issue, access).map((target) => {
    let label = STATUSES.find((item) => item.key === target).label + ' →';
    if (target === 'closed' && issue.status === 'open') label = 'Close without a fix…';
    if (target === 'resolved') label = 'Record QA checks →';
    if (target === 'in_progress' && issue.status !== 'open') label = 'Reject & reopen';
    return (
      <button
        key={target}
        className="button button-small button-quiet"
        onClick={() => onStatus(issue, target)}
      >
        {label}
      </button>
    );
  });
}

function IssueCard({ issue, onStatus, access, onOpen }) {
  return (
    <article
      className="issue-card"
      draggable={destinations(issue, access).length > 0}
      onDragStart={(event) => event.dataTransfer.setData('text/plain', issue._id)}
    >
      <button className="issue-card-open" onClick={() => onOpen(issue)}>
        <div className="issue-card-meta">
          <span className="issue-key">{issue.key}</span>
          <SeverityBadge severity={issue.severity} />
        </div>
        <h3>{issue.title}</h3>
        {issue.description && <p>{issue.description}</p>}
      </button>
      <div className="issue-card-footer">
        <span className="priority-tag">{issue.priority}</span>
        <RiskBadge risk={issue.risk} />
        <span className="assignee-avatar" title={issue.assignee?.name || 'Unassigned'}>
          {issue.assignee?.name?.slice(0, 1).toUpperCase() || '—'}
        </span>
      </div>
      <StatusAction issue={issue} onStatus={onStatus} access={access} />
    </article>
  );
}
