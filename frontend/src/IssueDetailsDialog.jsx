import { useState } from 'react';
import { Modal } from './Shared.jsx';
import { RiskBadge, SeverityBadge, StatusBadge } from './IssueBadges.jsx';
export function IssueDetailsDialog({
  onDismissIssue,
  archived,
  issues,
  issue,
  team,
  releases,
  onEdit,
  admin,
  onClose,
  onComment,
  onAssign,
}) {
  const [posting, setPosting] = useState(false);
  async function submitComment(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get('body') || '');
    if (!body.trim()) return;
    setPosting(true);
    const saved = await onComment(issue._id, body);
    if (saved) form.reset();
    setPosting(false);
  }

  return (
    <Modal title={`${issue.key} · ${issue.title}`} onClose={onClose}>
      <div className="issue-detail-meta">
        <StatusBadge status={issue.status} />
        <SeverityBadge severity={issue.severity} />
        <RiskBadge risk={issue.risk} />
        <span className="priority-tag">{issue.priority}</span>
      </div>
      <div className="issue-detail-section">
        <h3>Description</h3>
        <p>{issue.description}</p>
      </div>
      {issue.stepsToReproduce && <DetailField label="Steps to reproduce" value={issue.stepsToReproduce} />}
      {issue.expectedResult && <DetailField label="Expected result" value={issue.expectedResult} />}
      {issue.actualResult && <DetailField label="Actual result" value={issue.actualResult} />}
      <div className="issue-detail-columns">
        <DetailField label="Reported by" value={issue.reporter?.name || 'Unknown'} />
        <DetailField label="Assigned to" value={issue.assignee?.name || 'Unassigned'} />
      </div>
      <DetailField
        label="Module · impact · release"
        value={[
          issue.module || 'Unspecified',
          issue.userImpact,
          releases.find((r) => r._id === issue.release)?.version || 'No release',
        ].join(' · ')}
      />
      {issue.risk && (
        <DetailField
          label="Risk contributions"
          value={Object.entries(issue.risk.factors)
            .map(([name, factor]) => name + ' +' + factor.contribution)
            .join(' · ')}
        />
      )}
      {issue.resolution && (
        <DetailField
          label="Resolution"
          value={
            issue.resolution === 'duplicate'
              ? 'Duplicate of ' +
                (issues.find((candidate) => candidate._id === issue.duplicateOf)?.key || issue.duplicateOf)
              : issue.resolution === 'wontfix'
                ? 'Won’t fix'
                : 'Fixed'
          }
        />
      )}
      {onDismissIssue && issue.status === 'open' && (
        <button className="button button-quiet" onClick={onDismissIssue}>
          Close without a fix…
        </button>
      )}
      {issue.fixDescription && <DetailField label="Fix" value={issue.fixDescription} />}
      {issue.verificationHistory?.map((result) => (
        <DetailField
          key={result._id}
          label={result.passed ? 'QA passed' : 'QA rejected'}
          value={result.comment || result.verifier?.name}
        />
      ))}
      {onEdit && ['open', 'in_progress'].includes(issue.status) && (
        <button className="button button-secondary" onClick={onEdit}>
          Edit issue
        </button>
      )}
      {admin && ['open', 'in_progress'].includes(issue.status) && (
        <label className="assign-field">
          Assign to
          <select
            value={issue.assignee?._id || ''}
            onChange={(event) => onAssign(issue._id, event.target.value)}
          >
            <option value="">Unassigned</option>
            {team
              .filter((member) => member.role === 'developer')
              .map((member) => (
                <option value={member.user.id} key={member.user.id}>
                  {member.user.name} · Developer
                </option>
              ))}
          </select>
        </label>
      )}
      {issue.verification && (
        <div className="gate-summary">
          <b>QA quality gates</b>
          <span>
            {
              ['testCaseCreated', 'testPassed', 'regressionPassed', 'documentationUpdated'].filter(
                (key) => issue.verification[key],
              ).length
            }
            /4 complete
          </span>
        </div>
      )}
      <section className="issue-detail-section">
        <h3>Discussion</h3>
        {issue.comments?.length ? (
          <div className="comment-list">
            {issue.comments.map((comment) => (
              <article className="comment" key={comment._id || `${comment.createdAt}-${comment.body}`}>
                <b>{comment.author?.name || 'Team member'}</b>
                <small>{new Date(comment.createdAt).toLocaleString()}</small>
                <p>{comment.body}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted">No comments yet.</p>
        )}
        {!archived && (
          <form className="comment-form" onSubmit={submitComment}>
            <textarea name="body" placeholder="Add a comment…" maxLength="3000" rows="2" required />
            <button className="button button-secondary" disabled={posting}>
              {posting ? 'Posting…' : 'Comment'}
            </button>
          </form>
        )}
      </section>
      {issue.activity?.length > 0 && (
        <section className="issue-detail-section">
          <h3>Activity</h3>
          <div className="activity-list">
            {issue.activity
              .slice()
              .reverse()
              .slice(0, 8)
              .map((activity) => (
                <p key={activity._id || `${activity.createdAt}-${activity.action}`}>
                  <b>{activity.actor?.name || 'Team member'}</b> {activity.action.replace('_', ' ')}
                  {activity.toStatus && (
                    <>
                      {' '}
                      to <StatusBadge status={activity.toStatus} />
                    </>
                  )}{' '}
                  <small>{new Date(activity.createdAt).toLocaleDateString()}</small>
                </p>
              ))}
          </div>
        </section>
      )}
    </Modal>
  );
}

function DetailField({ label, value }) {
  return (
    <div className="detail-field">
      <span>{label}</span>
      <p>{value}</p>
    </div>
  );
}
