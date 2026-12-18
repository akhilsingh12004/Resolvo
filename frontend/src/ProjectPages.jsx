import { EmptyState } from './Shared.jsx';
import { ReleaseSummary } from './Workflow.jsx';
export function ProjectsPage({ projects, onCreate, onSelect, userId, onChangeStatus }) {
  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">WORKSPACE</p>
          <h1>Projects</h1>
          <p className="muted">Manage project spaces and quality work.</p>
        </div>
        <button className="button button-primary" onClick={onCreate}>
          ＋ New project
        </button>
      </div>
      {projects.length ? (
        <div className="project-grid">
          {projects.map((project) => (
            <div key={project._id} className="project-entry">
              <button className="project-card" onClick={() => onSelect(project._id)}>
                <div className="project-card-top">
                  <span className="project-icon">{project.name.slice(0, 1).toUpperCase()}</span>
                  <span className="status-tag">{project.status || 'active'}</span>
                </div>
                <h2>{project.name}</h2>
                <p className="muted">{project.description || 'No project description yet.'}</p>
                <div className="project-card-footer">
                  <span>{project.statistics?.total || 0} issues</span>
                  <span>{project.members?.length || 0} members</span>
                </div>
              </button>
              {userId &&
                project.members?.some(
                  ({ user, role }) => role === 'admin' && (user?._id || user) === userId,
                ) && (
                  <button
                    className="button button-small button-quiet"
                    onClick={() => onChangeStatus(project)}
                  >
                    {project.status === 'archived' ? 'Reactivate project' : 'Archive project'}
                  </button>
                )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Create your first project"
          text="Projects keep issues, releases, and team access organized."
          action="New project"
          onAction={onCreate}
        />
      )}
    </section>
  );
}
export function TeamPage({ activeProject, team, user, admin, onAdd, removeMember }) {
  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{activeProject?.name || 'PROJECT'}</p>
          <h1>Team</h1>
          <p className="muted">Manage project membership and responsibilities.</p>
        </div>
        {admin && (
          <button className="button button-primary" disabled={!activeProject} onClick={onAdd}>
            ＋ Add member
          </button>
        )}
      </div>
      {activeProject ? (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Project members</h2>
              <p className="muted">Access is scoped to this project.</p>
            </div>
            <span className="column-count">{team.length}</span>
          </div>
          <div className="team-list">
            {team.map((member) => (
              <div className="team-row" key={member.user.id}>
                <span className="user-avatar">{member.user.name?.slice(0, 1).toUpperCase()}</span>
                <div className="team-person">
                  <b>{member.user.name}</b>
                  <small>{member.user.email}</small>
                </div>
                <span className="role-tag">{member.role.replace('_', ' ')}</span>
                {admin && member.user.id !== user?.id && (
                  <button
                    className="button button-small button-quiet"
                    onClick={() => removeMember(member.user.id)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <EmptyState title="Choose a project" text="Select a project to see its members." />
      )}
    </section>
  );
}
export function ReleasesPage({ activeProject, admin, releaseReadiness, onCreate, onEdit }) {
  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{activeProject?.name || 'PROJECT'}</p>
          <h1>Releases</h1>
          <p className="muted">Track release quality gates and blocking issues.</p>
        </div>
        {admin && (
          <button className="button button-primary" disabled={!activeProject} onClick={onCreate}>
            ＋ New release
          </button>
        )}
      </div>
      <p className="readiness-disclaimer">
        Readiness is an application-defined decision-support indicator, not a guarantee of software quality.
      </p>
      {releaseReadiness.length ? (
        <div className="release-list">
          {releaseReadiness.map((item) => (
            <ReleaseSummary key={item.release._id} item={item} onEdit={admin ? onEdit : null} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No releases yet"
          text="Create a release to track scoped issues, test coverage, and readiness blockers."
          action={admin ? 'Create release' : undefined}
          onAction={onCreate}
        />
      )}
    </section>
  );
}
