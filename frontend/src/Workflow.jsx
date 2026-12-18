const levels = ['critical', 'high', 'medium', 'low'];

export function IssueFields({ issue, releases, modules, admin }) {
  return <>
    <label>Title<input name="title" defaultValue={issue?.title} required maxLength="200" autoFocus /></label>
    <label>Description<textarea name="description" defaultValue={issue?.description} required maxLength="10000" /></label>
    <label>Steps to reproduce<textarea name="stepsToReproduce" defaultValue={issue?.stepsToReproduce} maxLength="10000" /></label>
    <div className="form-row">
      <label>Expected result<textarea name="expectedResult" defaultValue={issue?.expectedResult} maxLength="3000" /></label>
      <label>Actual result<textarea name="actualResult" defaultValue={issue?.actualResult} maxLength="3000" /></label>
    </div>
    <div className="form-row">
      <label>Severity<select name="severity" defaultValue={issue?.severity || 'medium'}>{levels.map(level => <option key={level}>{level}</option>)}</select></label>
      <label>Priority<select name="priority" defaultValue={issue?.priority || 'p2'}>{['p1','p2','p3','p4'].map(p => <option key={p}>{p}</option>)}</select></label>
    </div>
    <label>User impact<select name="userImpact" defaultValue={issue?.userImpact || 'medium'}>{levels.map(level => <option key={level}>{level}</option>)}</select></label>
    <label>Application module<input name="module" defaultValue={issue?.module} list="modules" maxLength="80" /></label>
    <datalist id="modules">{modules?.map(name => <option key={name} value={name} />)}</datalist>
    {admin && <label>Target release<select name="release" defaultValue={issue?.release || ''}>
      <option value="">No release</option>
      {releases.map(release => <option key={release._id} value={release._id}>{release.version}</option>)}
    </select></label>}
  </>;
}

const percent = value => value == null ? '—' : value + '%';

export function ReleaseSummary({ item, onEdit }) {
  const { release, readiness, error } = item;
  const stats = readiness?.breakdown;
  return <article className="panel release-card">
    <div className="release-heading">
      <div><p className="eyebrow">VERSION</p><h2>{release.version}</h2><p className="muted">{release.description}</p></div>
      <span className={'readiness-status readiness-' + readiness?.status}>{readiness?.status.replaceAll('_',' ') || 'unavailable'}</span>
    </div>
    {error ? <p role="alert">{error}</p> : <>
      <div className="release-score"><strong>{readiness.score ?? '—'}</strong>
        <span>{readiness.missing.length ? 'Missing ' + readiness.missing.join(', ') : 'Readiness score / 100'}</span>
      </div>
      <div className="release-facts">
        <span>{readiness.unresolvedCount} of {readiness.issueCount} unresolved</span>
        <span>{percent(stats.resolutionRate)} closed</span><span>{percent(stats.qaPassRate)} QA pass rate</span>
        <span>{percent(release.coverage)} coverage</span><span>CI {release.ciPassed == null ? 'unknown' : release.ciPassed ? 'passed' : 'failed'}</span>
        <span>Issue penalty {stats.issuePenalty}</span><span>QA gates {stats.gatesPassed ? 'complete for recorded fixes' : 'pending'}</span>
      </div>
      {!!readiness.blockers.length && <div className="blocker-list"><b>Release blocked</b>
        <ul>{readiness.blockers.map(reason => <li key={reason}>{reason}</li>)}</ul>
        {readiness.blockingIssues.map(issue => <p key={issue.key}>{issue.key} · {issue.title} — {issue.reasons.join(', ')}</p>)}
      </div>}
    </>}
    {onEdit && <button className="button button-quiet" onClick={() => onEdit(release)}>Edit release</button>}
  </article>;
}
