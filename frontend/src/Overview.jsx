import { Metric } from './Analytics.jsx';
import { EmptyState } from './Shared.jsx';
import { IssueTable } from './IssueViews.jsx';
export function Overview({
  user,
  activeProject,
  projects,
  admin,
  issues,
  loading,
  reportButton,
  selectProject,
  openIssue,
  onProjectEdit,
  onViewAll,
  onCreate,
  canReport,
}) {
  const issueCount = issues.length;
  const openCount = issues.filter((issue) =>
    ['open', 'in_progress', 'ready_for_qa', 'testing'].includes(issue.status),
  ).length;
  const criticalCount = issues.filter(
    (issue) => issue.severity === 'critical' && issue.status !== 'closed',
  ).length;
  const qaCount = issues.filter(
    (issue) => issue.status === 'ready_for_qa' || issue.status === 'testing',
  ).length;

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR QUALITY OVERVIEW</p>
          <h1>Good to see you, {user?.name?.split(' ')[0]}</h1>
          <p className="muted">
            Here’s the latest across {activeProject ? activeProject.name : 'your workspace'}.
          </p>
        </div>
        <div className="heading-actions">
          {admin && (
            <button className="button button-quiet" onClick={onProjectEdit}>
              Edit project
            </button>
          )}
          <select
            aria-label="Active project"
            value={activeProject?._id || ''}
            onChange={(event) => selectProject(event.target.value)}
          >
            <option value="" disabled>
              {projects.length ? 'Choose a project' : 'No projects'}
            </option>
            {projects.map((project) => (
              <option key={project._id} value={project._id}>
                {project.name}
              </option>
            ))}
          </select>
          {reportButton}
        </div>
      </div>
      <section className="metric-grid" aria-label="Project statistics">
        <Metric label="Total issues" value={issueCount} icon="◎" foot="In current project" />
        <Metric label="Active issues" value={openCount} icon="◷" foot="Across current project" />
        <Metric label="Awaiting QA" value={qaCount} icon="✓" foot="Ready for verification" />
        <Metric
          label="Critical blockers"
          value={criticalCount}
          icon="!"
          foot="Unresolved critical issues"
          danger={criticalCount > 0}
        />
      </section>
      <section className="panel recent-panel">
        <div className="panel-heading">
          <div>
            <h2>Recent issues</h2>
            <p className="muted">Latest reported and updated issues</p>
          </div>
          <button className="button button-quiet" onClick={onViewAll}>
            View all <span>→</span>
          </button>
        </div>
        {loading ? (
          <p role="status">Loading issues…</p>
        ) : issues.length ? (
          <IssueTable issues={issues.slice(0, 6)} onOpen={openIssue} />
        ) : (
          <EmptyState
            title={activeProject ? 'No issues yet' : 'Choose or create a project'}
            text={
              activeProject
                ? canReport
                  ? 'Report an issue to start tracking quality in this project.'
                  : 'This project has no reported issues.'
                : 'Projects and their live issue metrics will appear here.'
            }
            action={activeProject ? canReport && 'Report an issue' : 'Create project'}
            onAction={onCreate}
          />
        )}
      </section>
    </>
  );
}
