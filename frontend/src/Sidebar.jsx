import { Logo } from './AuthScreen.jsx';
export function Sidebar({
  user,
  page,
  projects,
  activeProject,
  issueCount,
  onNavigate,
  onCreate,
  selectProject,
  signOut,
  signOutAll,
}) {
  return (
    <aside className="sidebar">
      <Logo />
      <button onClick={() => onNavigate('Projects')} className="workspace-switch">
        <span className="workspace-avatar">R</span>
        <span>
          <b>Resolvo workspace</b>
          <small>Team workspace</small>
        </span>
        <span className="chevron">⌄</span>
      </button>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="nav-list" aria-label="Main navigation">
        {[
          ['Overview', '◫'],
          ['Projects', '▦'],
          ['Issues', '☷'],
          ['Board', '▤'],
          ['My issues', '↗'],
          ['Team', '♙'],
          ['Releases', '◇'],
          ['Analytics', '⌁'],
        ].map(([label, icon]) => (
          <button
            key={label}
            className={`nav-item ${page === label ? 'active' : ''}`}
            title={label}
            onClick={() => {
              onNavigate(label);
            }}
          >
            <span className="nav-icon">{icon}</span>
            {label}
            {label === 'Issues' && issueCount > 0 && <span className="nav-count">{issueCount}</span>}
          </button>
        ))}
      </nav>
      <div className="sidebar-label project-label">
        YOUR PROJECTS{' '}
        <button title="Create project" onClick={onCreate}>
          +
        </button>
      </div>
      <div className="project-shortcuts">
        {projects.slice(0, 6).map((project) => (
          <button
            key={project._id}
            className={`project-shortcut ${project._id === activeProject?._id ? 'selected' : ''}`}
            onClick={() => {
              selectProject(project._id);
              onNavigate('Overview');
            }}
          >
            <span className="project-dot">{project.name.charAt(0).toUpperCase()}</span>
            <span className="truncate">{project.name}</span>
          </button>
        ))}
        {!projects.length && <span className="sidebar-empty">No projects yet</span>}
      </div>
      <div className="sidebar-bottom">
        <div className="user-summary">
          <span className="user-avatar">{user?.name?.slice(0, 1).toUpperCase()}</span>
          <span>
            <b>{user?.name}</b>
            <small>{user?.email}</small>
          </span>
        </div>
        <button className="signout-button" onClick={signOut}>
          Sign out
        </button>
        <button className="signout-button" onClick={signOutAll}>
          Sign out all devices
        </button>
      </div>
    </aside>
  );
}
