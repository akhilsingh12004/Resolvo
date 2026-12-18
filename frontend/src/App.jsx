import { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';

import { api } from './services/api.js';
import { IssueFields, ReleaseSummary } from './Workflow.jsx';
const STATUSES = [
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'ready_for_qa', label: 'Ready for QA' },
  { key: 'testing', label: 'Testing' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Closed' },
];

function Logo() {
  return <div className="brand-mark"><span>R</span><strong>resolvo</strong></div>;
}

function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    const registering = mode === 'register';
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const result = await api(`/auth/${registering ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (registering) {
        setMode('login');
        setNotice(result || 'If registration is available, you can now sign in.');
        return;
      }
      onAuthenticated(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-brand"><Logo /></div>
      <section className="auth-card">
        <p className="eyebrow">SOFTWARE QUALITY, IN FOCUS</p>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="muted">{mode === 'login' ? 'Sign in to pick up where your team left off.' : 'Bring your team’s quality workflow together.'}</p>
        <form onSubmit={submit} className="form-stack">
          {mode === 'register' && <label>Full name<input name="name" autoComplete="name" required maxLength="100" /></label>}
          <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength="8" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {notice && <p className="alert alert-success" role="status">{notice}</p>}
          <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
        <p className="auth-switch">
          {mode === 'login' ? 'New to Resolvo?' : 'Already have an account?'}
          <button className="text-button" onClick={() => { setError(''); setNotice(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
            {mode === 'login' ? 'Create account' : 'Sign in'}
          </button>
        </p>
      </section>
      <p className="auth-tagline">Find defects. Validate fixes. Release with confidence.</p>
    </main>
  );
}

function App() {
  const [session, reset] = useState(0);
  const resetSession = useCallback(() => reset(value => value + 1), []);
  return <Workspace key={session} reset={resetSession} />;
}

function Workspace({ reset }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('resolvo-token'));
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [issueRows, setIssueRows] = useState([]);
  const [issuesProjectId, setIssuesProjectId] = useState('');
  const [releases, setReleases] = useState([]);
  const [releaseReadiness, setReleaseReadiness] = useState([]);
  const [teamRows, setTeamRows] = useState([]);
  const [teamProjectId, setTeamProjectId] = useState('');
  const [activeProjectId, setActiveProjectId] = useState('');
  const [page, setPage] = useState('Overview');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [showReleaseForm, setShowReleaseForm] = useState(false);
  const [verificationIssue, setVerificationIssue] = useState(null);
  const [revision, setRevision] = useState(0);
  const [sort, setSort] = useState('updated');
  const [fixIssue, setFixIssue] = useState(null);
  const [editing, setEditing] = useState(null);
  const [projectEdit, setProjectEdit] = useState(false);
  const [releaseEdit, setReleaseEdit] = useState(null);
  const refresh = () => setRevision(value => value + 1);
  const [selectedIssue, setSelectedIssue] = useState(null);

  const activeProject = projects.find((project) => project._id === activeProjectId) || projects[0];
  const projectPath = activeProject ? `/projects/${activeProject._id}` : '';
  const issues = useMemo(
    () => issuesProjectId === activeProjectId ? issueRows : [],
    [issueRows, issuesProjectId, activeProjectId],
  );
  const team = teamProjectId === activeProjectId ? teamRows : [];

  const loadWorkspace = useCallback(async (authToken, signal) => {
    try {
      const [profile, projectList] = await Promise.all([
        api('/auth/me', { token: authToken }),
        api('/projects', { token: authToken }),
      ]);
      if (signal.aborted) return;
      setUser(profile.user);
      setProjects(projectList);
      setActiveProjectId((current) => projectList.some((project) => project._id === current)
        ? current : projectList[0]?._id || '');
    } catch (requestError) {
      if (signal.aborted) return;
      setError(requestError.message);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    if (token) void Promise.resolve().then(() => loadWorkspace(token, controller.signal));
    return () => controller.abort();
  }, [token, loadWorkspace, revision]);

  useEffect(() => {
    function expireSession() {
      sessionStorage.removeItem('resolvo-token');
      reset();
    }
    window.addEventListener('resolvo:unauthorized', expireSession);
    return () => window.removeEventListener('resolvo:unauthorized', expireSession);
  }, [reset]);

  useEffect(() => {
    if (!token || !activeProjectId) {
      return;
    }
    let cancelled = false;
    api(`/projects/${activeProjectId}/issues`, { token })
      .then((data) => {
        if (!cancelled) {
          setIssueRows(data);
          setIssuesProjectId(activeProjectId);
        }
      })
      .catch((requestError) => { if (!cancelled) setError(requestError.message); });
    return () => { cancelled = true; };
  }, [token, activeProjectId, revision]);

  useEffect(() => {
    if (!token || !activeProjectId || page !== 'Team') return undefined;
    let cancelled = false;
    api(`/projects/${activeProjectId}/team`, { token })
      .then((data) => {
        if (!cancelled) {
          setTeamRows(data.members);
          setTeamProjectId(activeProjectId);
        }
      })
      .catch((requestError) => { if (!cancelled) setError(requestError.message); });
    return () => { cancelled = true; };
  }, [token, activeProjectId, page, revision]);

  useEffect(() => {
    if (!token || !activeProjectId) return undefined;
    let cancelled = false;
    api(`/projects/${activeProjectId}/releases`, { token })
      .then(async (items) => {
        const readiness = page !== 'Releases' ? [] : await Promise.all(items.map((item) =>
          api(`/projects/${activeProjectId}/releases/${item._id}/readiness`, { token })
            .then((result) => ({ ...result, release: item }))
            .catch((requestError) => ({ release: item, error: requestError.message })),
        ));
        if (!cancelled) {
          setReleases(items);
          setReleaseReadiness(readiness);
        }
      })
      .catch((requestError) => { if (!cancelled) setError(requestError.message); });
    return () => { cancelled = true; };
  }, [token, activeProjectId, revision, page]);

  const visibleIssues = useMemo(() => issues.filter((issue) => {
    const matchesSearch = `${issue.key} ${issue.title} ${issue.description}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (severityFilter === 'all' || issue.severity === severityFilter);
  }).sort((a,b) => sort === 'risk' ? b.risk.score - a.risk.score
    : sort === 'priority' ? a.priority.localeCompare(b.priority) : 0), [issues, search, severityFilter, sort]);
  const myIssues = visibleIssues.filter((issue) => (issue.assignee?._id || issue.assignee) === user?.id);

  function authenticated(result) {
    sessionStorage.setItem('resolvo-token', result.token);
    setToken(result.token);
    setUser(result.user);
    setError('');
  }

  function signOut() {
    api('/auth/logout', { token, method: 'POST' }).catch(() => {});
    sessionStorage.removeItem('resolvo-token');
    reset();
  }

  function selectProject(id) {
    setActiveProjectId(id);
    setReleaseReadiness([]);
    setReleases([]);
    setSearch('');
    setSeverityFilter('all');
    setError('');
    setNotice('');
    refresh();
  }

  async function createProject(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const payload = Object.fromEntries(form);
      payload.modules = payload.modules.split(',').map(name => name.trim()).filter(Boolean);
      const project = await api(projectEdit ? projectPath : '/projects', {
        token, method: projectEdit ? 'PATCH' : 'POST', body: JSON.stringify(payload),
      });
      setProjects(current => [project, ...current.filter(item => item._id !== project._id)]);
      selectProject(project._id);
      setProjectEdit(false);
      setShowProjectForm(false);
      setNotice(projectEdit ? 'Project updated' : 'Project created');
    } catch (requestError) { setError(requestError.message); }
  }

  async function createIssue(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const path = projectPath + '/issues' + (editing ? '/' + editing._id : '');
      const issue = await api(path, {
        token, method: editing ? 'PATCH' : 'POST', body: JSON.stringify(Object.fromEntries(form)),
      });
      refresh();
      setEditing(null);
      setShowIssueForm(false);
      setNotice(editing ? 'Issue updated' : issue.potentialDuplicates?.length
        ? `${issue.key} created. Potential matches: ${issue.potentialDuplicates.map((match) => `${match.key} (${match.similarity}%)`).join(', ')}`
        : `${issue.key} created`);
    } catch (requestError) { setError(requestError.message); }
  }

  async function changeStatus(issue, status, verification, note, fixDescription) {
    setError('');
    if (status === 'ready_for_qa' && !fixDescription) return setFixIssue(issue);
    if (issue.status === 'testing' && ['resolved', 'in_progress'].includes(status) && !verification) {
      return setVerificationIssue(issue);
    }
    try {
      await api(`${projectPath}/issues/${issue._id}/status`, {
        token, method: 'PATCH', body: JSON.stringify({ status, fixDescription, ...(verification ? { verification } : {}), ...(note ? { note } : {}) }),
      });
      refresh();
      setFixIssue(null);
      setVerificationIssue(null);
      setNotice(`${issue.key} moved to ${STATUSES.find((item) => item.key === status)?.label}`);
    } catch (requestError) { setError(requestError.message); }
  }

  async function addMember(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const updated = await api(`${projectPath}/members`, {
        token, method: 'POST', body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      setProjects((current) => current.map((item) => item._id === updated._id ? updated : item));
      refresh();
      setShowMemberForm(false);
      setNotice('Team member added');
    } catch (requestError) { setError(requestError.message); }
  }

  async function createRelease(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const payload = Object.fromEntries(form);
      payload.ciPassed = payload.ciPassed === '' ? null : payload.ciPassed === 'true';
      const release = await api(projectPath + '/releases' + (releaseEdit ? '/' + releaseEdit._id : ''), {
        token, method: releaseEdit ? 'PATCH' : 'POST', body: JSON.stringify(payload),
      });
      refresh();
      setReleaseEdit(null);
      setShowReleaseForm(false);
      setNotice(`Release ${release.version} saved`);
      setPage('Releases');
    } catch (requestError) { setError(requestError.message); }
  }

  async function removeMember(memberId) {
    try {
      await api(`${projectPath}/members/${memberId}`, { token, method: 'DELETE' });
      setTeamRows((current) => current.filter((member) => member.user.id !== memberId));
      refresh();
      setNotice('Team member removed');
    } catch (requestError) { setError(requestError.message); }
  }

  async function openIssue(issue) {
    setSelectedIssue(issue);
    try {
      const [details, members] = await Promise.all([
        api(`${projectPath}/issues/${issue._id}`, { token }),
        api(`${projectPath}/team`, { token }),
      ]);
      setSelectedIssue(details);
      setTeamRows(members.members);
      setTeamProjectId(activeProjectId);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function addComment(issueId, body) {
    try {
      await api(`${projectPath}/issues/${issueId}/comments`, {
        token, method: 'POST', body: JSON.stringify({ body }),
      });
      setSelectedIssue(await api(`${projectPath}/issues/${issueId}`, { token }));
      setNotice('Comment added');
      return true;
    } catch (requestError) { setError(requestError.message); }
    return false;
  }

  async function assignIssue(issueId, assignee) {
    try {
      await api(`${projectPath}/issues/${issueId}`, {
        token, method: 'PATCH', body: JSON.stringify({ assignee }),
      });
      refresh();
      setSelectedIssue(await api(`${projectPath}/issues/${issueId}`, { token }));
      setNotice('Issue assignment updated');
    } catch (requestError) { setError(requestError.message); }
  }

  if (!token) return <AuthScreen onAuthenticated={authenticated} />;

  const issueCount = issues.length;
  const openCount = issues.filter((issue) => ['open', 'in_progress', 'ready_for_qa', 'testing'].includes(issue.status)).length;
  const criticalCount = issues.filter((issue) => issue.severity === 'critical' && issue.status !== 'closed').length;
  const qaCount = issues.filter((issue) => issue.status === 'ready_for_qa' || issue.status === 'testing').length;
  const role = activeProject?.members?.find(member => (member.user?._id || member.user) === user?.id)?.role;
  const admin = role === 'admin';
  const canReport = admin || role === 'developer';

  if (token && !user && error) return <main role="alert">{error} <button onClick={refresh}>Retry</button> <button onClick={signOut}>Sign out</button></main>;
  if (token && !user) return <main className="loading-screen"><Logo /><p>Loading your workspace…</p></main>;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Logo />
        <button onClick={() => setPage('Projects')} className="workspace-switch"><span className="workspace-avatar">R</span><span><b>Resolvo workspace</b><small>Team workspace</small></span><span className="chevron">⌄</span></button>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Main navigation">
          {[
            ['Overview', '◫'], ['Projects', '▦'], ['Issues', '☷'], ['Board', '▤'], ['My issues', '↗'], ['Team', '♙'], ['Releases', '◇'], ['Analytics', '⌁'],
          ].map(([label, icon]) => (
            <button key={label} className={`nav-item ${page === label ? 'active' : ''}`} title={label} onClick={() => { setPage(label); setError(''); setNotice(''); }}>
              <span className="nav-icon">{icon}</span>{label}
              {label === 'Issues' && issueCount > 0 && <span className="nav-count">{issueCount}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-label project-label">YOUR PROJECTS <button title="Create project" onClick={() => setShowProjectForm(true)}>+</button></div>
        <div className="project-shortcuts">
          {projects.slice(0, 6).map((project) => (
            <button key={project._id} className={`project-shortcut ${project._id === activeProject?._id ? 'selected' : ''}`} onClick={() => { selectProject(project._id); setPage('Overview'); }}>
              <span className="project-dot">{project.name.charAt(0).toUpperCase()}</span><span className="truncate">{project.name}</span>
            </button>
          ))}
          {!projects.length && <span className="sidebar-empty">No projects yet</span>}
        </div>
        <div className="sidebar-bottom">
          <div className="user-summary"><span className="user-avatar">{user?.name?.slice(0, 1).toUpperCase()}</span><span><b>{user?.name}</b><small>{user?.email}</small></span></div>
          <button className="signout-button" onClick={signOut}>Sign out</button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span>/</span><strong>{page}</strong></div>
          <div className="topbar-actions">
            <button className="button button-quiet" onClick={refresh}>Refresh</button>
            <span className="avatar-button" title={user?.email}>{user?.name?.slice(0, 1).toUpperCase()}</span>
          </div>
        </header>

        <div className="content-area">
          {error && <div role="alert" className="error-overlay"><button onClick={() => setError('')}>{error} · Dismiss</button></div>}
          {notice && <div className="alert alert-success" role="status"><span>{notice}</span><button onClick={() => setNotice('')}>Dismiss</button></div>}
          {page === 'Overview' && (
            <>
              <div className="page-heading">
                  <div><p className="eyebrow">YOUR QUALITY OVERVIEW</p><h1>Good to see you, {user?.name?.split(' ')[0]}</h1><p className="muted">Here’s the latest across {activeProject ? activeProject.name : 'your workspace'}.</p></div>
                  <div className="heading-actions">{admin && <button className="button button-quiet" onClick={() => setProjectEdit(true)}>Edit project</button>}<select aria-label="Active project" value={activeProject?._id || ''} onChange={(event) => selectProject(event.target.value)}><option value="" disabled>{projects.length ? 'Choose a project' : 'No projects'}</option>{projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}</select><button className="button button-primary" onClick={() => setShowIssueForm(true)} disabled={!canReport}>＋ Report issue</button></div>
              </div>
              <section className="metric-grid" aria-label="Project statistics">
                <Metric label="Total issues" value={issueCount} icon="◎" foot="In current project" />
                <Metric label="Active issues" value={openCount} icon="◷" foot="Across current project" />
                <Metric label="Awaiting QA" value={qaCount} icon="✓" foot="Ready for verification" />
                <Metric label="Critical blockers" value={criticalCount} icon="!" foot="Unresolved critical issues" danger={criticalCount > 0} />
              </section>
              <section className="panel recent-panel">
                <div className="panel-heading"><div><h2>Recent issues</h2><p className="muted">Latest reported and updated issues</p></div><button className="button button-quiet" onClick={() => setPage('Issues')}>View all <span>→</span></button></div>
                {activeProject && issuesProjectId !== activeProjectId ? <p role="status">Loading issues…</p> : issues.length ? <IssueTable issues={issues.slice(0, 6)} onOpen={openIssue} /> : <EmptyState title={activeProject ? 'No issues yet' : 'Choose or create a project'} text={activeProject ? 'Report an issue to start tracking quality in this project.' : 'Projects and their live issue metrics will appear here.'} action={activeProject ? canReport && 'Report an issue' : 'Create project'} onAction={() => activeProject ? setShowIssueForm(true) : setShowProjectForm(true)} />}
              </section>
            </>
          )}

          {page === 'Projects' && (
            <section>
              <div className="page-heading"><div><p className="eyebrow">WORKSPACE</p><h1>Projects</h1><p className="muted">Manage project spaces and quality work.</p></div><button className="button button-primary" onClick={() => setShowProjectForm(true)}>＋ New project</button></div>
              {projects.length ? <div className="project-grid">{projects.map((project) => <button key={project._id} className="project-card" onClick={() => { selectProject(project._id); setPage('Overview'); }}><div className="project-card-top"><span className="project-icon">{project.name.slice(0, 1).toUpperCase()}</span><span className="status-tag">{project.status || 'active'}</span></div><h2>{project.name}</h2><p className="muted">{project.description || 'No project description yet.'}</p><div className="project-card-footer"><span>{project.statistics?.total || 0} issues</span><span>{project.members?.length || 0} members</span></div></button>)}</div> : <EmptyState title="Create your first project" text="Projects keep issues, releases, and team access organized." action="New project" onAction={() => setShowProjectForm(true)} />}
            </section>
          )}

          {page === 'Issues' && (
            <section>
              <div className="page-heading"><div><p className="eyebrow">{activeProject?.name || 'PROJECT'}</p><h1>Issues</h1><p className="muted">Triage, assign, and follow each issue through verification.</p></div><button className="button button-primary" disabled={!activeProject} onClick={() => setShowIssueForm(true)}>＋ Report issue</button></div>
              <Toolbar sort={sort} setSort={setSort} search={search} setSearch={setSearch} severity={severityFilter} setSeverity={setSeverityFilter} />
              <section className="panel"><IssueTable issues={visibleIssues} onStatus={changeStatus} onVerify={setVerificationIssue} onOpen={openIssue} /></section>
            </section>
          )}

          {page === 'My issues' && (
            <section>
              <div className="page-heading"><div><p className="eyebrow">{activeProject?.name || 'PROJECT'}</p><h1>My assigned issues</h1><p className="muted">Issues currently assigned to your account.</p></div></div>
              <Toolbar sort={sort} setSort={setSort} search={search} setSearch={setSearch} severity={severityFilter} setSeverity={setSeverityFilter} />
              <section className="panel"><IssueTable issues={myIssues} onStatus={changeStatus} onVerify={setVerificationIssue} onOpen={openIssue} /></section>
            </section>
          )}

          {page === 'Board' && activeProject && issuesProjectId !== activeProjectId && <p role="status">Loading board…</p>}
          {page === 'Board' && (!activeProject || issuesProjectId === activeProjectId) && (
            <section>
              <div className="page-heading"><div><p className="eyebrow">{activeProject?.name || 'PROJECT'}</p><h1>Issue board</h1><p className="muted">Move issues through the documented workflow.</p></div><button className="button button-primary" disabled={!activeProject} onClick={() => setShowIssueForm(true)}>＋ Report issue</button></div>
              <Toolbar sort={sort} setSort={setSort} search={search} setSearch={setSearch} severity={severityFilter} setSeverity={setSeverityFilter} />
              <div className="kanban-board">{STATUSES.map((status) => {
                const columnIssues = visibleIssues.filter((issue) => issue.status === status.key);
                return <section className="kanban-column" key={status.key} onDragOver={event => event.preventDefault()} onDrop={event => {
                  event.preventDefault();
                  const row = issues.find(issue => issue._id === event.dataTransfer.getData('text/plain'));
                  if (row && row.status !== status.key) changeStatus(row, status.key);
                }}><div className="column-heading"><span>{status.label}</span><span className="column-count">{columnIssues.length}</span></div>{columnIssues.map((issue) => <IssueCard key={issue._id} issue={issue} onStatus={changeStatus} onVerify={setVerificationIssue} onOpen={openIssue} />)}{!columnIssues.length && <p className="column-empty">No issues</p>}</section>;
              })}</div>
            </section>
          )}

          {page === 'Analytics' && (
            <section>
              <div className="page-heading"><div><p className="eyebrow">{activeProject?.name || 'PROJECT'}</p><h1>Quality analytics</h1><p className="muted">Live issue distribution for the selected project.</p></div></div>
              {issues.length ? <div className="analytics-grid"><section className="panel analytics-panel"><h2>By severity</h2>{['critical', 'high', 'medium', 'low'].map((severity) => <DistributionRow key={severity} label={severity} value={issues.filter((issue) => issue.severity === severity).length} total={issues.length} color={`bar-${severity}`} />)}</section><section className="panel analytics-panel"><h2>By status</h2>{STATUSES.map((status) => <DistributionRow key={status.key} label={status.label} value={issues.filter((issue) => issue.status === status.key).length} total={issues.length} color={`bar-${status.key}`} />)}</section><section className="panel analytics-panel analytics-wide"><h2>Module hotspots</h2>{Object.entries(issues.reduce((counts, issue) => { const name = issue.module || 'Unspecified'; counts[name] = (counts[name] || 0) + 1; return counts; }, {})).sort((left, right) => right[1] - left[1]).slice(0, 8).map(([name, count]) => <DistributionRow key={name} label={name} value={count} total={issues.length} color="bar-module" />)}</section></div> : <EmptyState title="Analytics need issue data" text="Create issues in this project to see live severity, workflow, and module breakdowns." />}
              <p className="analytics-note">Counts reflect issues returned for this project. They are descriptive and do not guarantee product quality.</p>
            </section>
          )}

          {page === 'Team' && (
            <section>
              <div className="page-heading"><div><p className="eyebrow">{activeProject?.name || 'PROJECT'}</p><h1>Team</h1><p className="muted">Manage project membership and responsibilities.</p></div>{admin && <button className="button button-primary" disabled={!activeProject} onClick={() => setShowMemberForm(true)}>＋ Add member</button>}</div>
              {activeProject ? <section className="panel"><div className="panel-heading"><div><h2>Project members</h2><p className="muted">Access is scoped to this project.</p></div><span className="column-count">{team.length}</span></div><div className="team-list">{team.map((member) => <div className="team-row" key={member.user.id}><span className="user-avatar">{member.user.name?.slice(0, 1).toUpperCase()}</span><div className="team-person"><b>{member.user.name}</b><small>{member.user.email}</small></div><span className="role-tag">{member.role.replace('_', ' ')}</span>{admin && member.user.id !== user?.id && <button className="button button-small button-quiet" onClick={() => removeMember(member.user.id)}>Remove</button>}</div>)}</div></section> : <EmptyState title="Choose a project" text="Select a project to see its members." /> }
            </section>
          )}

          {page === 'Releases' && (
            <section>
              <div className="page-heading"><div><p className="eyebrow">{activeProject?.name || 'PROJECT'}</p><h1>Releases</h1><p className="muted">Track release quality gates and blocking issues.</p></div>{admin && <button className="button button-primary" disabled={!activeProject} onClick={() => setShowReleaseForm(true)}>＋ New release</button>}</div>
              <p className="readiness-disclaimer">Readiness is an application-defined decision-support indicator, not a guarantee of software quality.</p>
              {releaseReadiness.length ? <div className="release-list">{releaseReadiness.map(item => <ReleaseSummary key={item.release._id} item={item} onEdit={admin ? setReleaseEdit : null} />)}</div> : <EmptyState title="No releases yet" text="Create a release to track scoped issues, test coverage, and readiness blockers." action={admin ? 'Create release' : undefined} onAction={() => setShowReleaseForm(true)} />}
            </section>
          )}
        </div>
      </main>

      {(showProjectForm || projectEdit) && <Modal title={projectEdit ? 'Edit project' : 'Create a project'} onClose={() => { setShowProjectForm(false); setProjectEdit(false); }}>
        <form className="form-stack" onSubmit={createProject}>
          <label>Project name<input name="name" required maxLength="200" defaultValue={projectEdit ? activeProject.name : ''} autoFocus /></label>
          <label>Description<textarea name="description" rows="3" maxLength="1000" defaultValue={projectEdit ? activeProject.description : ''} /></label>
          <label>Modules (comma separated)<input name="modules" defaultValue={projectEdit ? activeProject.modules.join(', ') : ''} /></label>
          <button className="button button-primary">{projectEdit ? 'Save changes' : 'Create project'}</button>
        </form>
      </Modal>}
      {(showIssueForm || editing) && <Modal title={editing ? 'Edit issue' : 'Report an issue'} onClose={() => { setShowIssueForm(false); setEditing(null); }}>
        <form className="form-stack" onSubmit={createIssue}>
          <IssueFields issue={editing} modules={activeProject.modules} releases={releases} admin={admin} />
          <button className="button button-primary">{editing ? 'Save changes' : 'Create issue'}</button>
        </form>
      </Modal>}
      {fixIssue && <Modal title={'Submit fix for ' + fixIssue.key} onClose={() => setFixIssue(null)}>
        <form className="form-stack" onSubmit={event => {
          event.preventDefault();
          changeStatus(fixIssue, 'ready_for_qa', null, null, new FormData(event.currentTarget).get('fix'));
        }}>
          <label>Fix description<textarea name="fix" required maxLength="3000" autoFocus /></label>
          <button className="button button-primary">Submit for QA</button>
        </form>
      </Modal>}
      {showMemberForm && <Modal title="Add a team member" onClose={() => setShowMemberForm(false)}><form className="form-stack" onSubmit={addMember}><label>Registered user email<input name="email" type="email" required autoFocus /></label><label>Project role<select name="role"><option value="developer">Developer</option><option value="qa_tester">QA Tester</option><option value="admin">Project Admin</option></select></label><p className="muted">Only registered accounts can be added.</p><div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setShowMemberForm(false)}>Cancel</button><button className="button button-primary">Add member</button></div></form></Modal>}
      {(showReleaseForm || releaseEdit) && <Modal title={releaseEdit ? 'Edit release' : 'Create a release'} onClose={() => { setShowReleaseForm(false); setReleaseEdit(null); }}>
        <form className="form-stack" onSubmit={createRelease}>
          <label>Version<input name="version" placeholder="1.0.0" required maxLength="40" disabled={!!releaseEdit} defaultValue={releaseEdit?.version} /></label>
          <label>Description<textarea name="description" rows="3" maxLength="3000" defaultValue={releaseEdit?.description} /></label>
          <div className="form-row">
            <label>Target date<input name="targetDate" type="date" defaultValue={releaseEdit?.targetDate?.slice(0,10)} /></label>
            <label>Test coverage (%)<input name="coverage" type="number" min="0" max="100" step="0.1" defaultValue={releaseEdit?.coverage} /></label>
          </div>
          <label>Release CI pipeline<select name="ciPassed" defaultValue={String(releaseEdit?.ciPassed ?? '')}>
            <option value="">Unknown</option><option value="true">Passed</option><option value="false">Failed</option>
          </select></label>
          <button className="button button-primary">{releaseEdit ? 'Save changes' : 'Create release'}</button>
        </form>
      </Modal>}
      {verificationIssue && <Modal title={`Verify ${verificationIssue.key}`} onClose={() => setVerificationIssue(null)}><form className="form-stack" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const verification = Object.fromEntries(['testCaseCreated', 'testPassed', 'regressionPassed', 'documentationUpdated'].map((key) => [key, form.get(key) === 'on']));
        verification.comment = String(form.get('comment') || '');
        changeStatus(verificationIssue, 'resolved', verification);
      }}><p className="muted">Fix submitted · {verificationIssue.fixDescription}. Record all passing checks or explain the rejection in notes.</p>{[['testCaseCreated', 'Test case created'], ['testPassed', 'Test passed on fixed version'], ['regressionPassed', 'Regression check passed'], ['documentationUpdated', 'Release documentation updated']].map(([key, label]) => <label className="check-label" key={key}><input type="checkbox" name={key} />{label}</label>)}<label>Verification notes<textarea name="comment" rows="3" maxLength="3000" /></label><div className="modal-actions modal-actions-wrap"><button type="button" className="button button-quiet" onClick={() => setVerificationIssue(null)}>Cancel</button><button type="button" className="button button-quiet" onClick={(event) => {
          const form = new FormData(event.currentTarget.form);
          const verification = Object.fromEntries(['testCaseCreated', 'testPassed', 'regressionPassed', 'documentationUpdated'].map((key) => [key, form.get(key) === 'on']));
          verification.comment = String(form.get('comment') || '');
          changeStatus(verificationIssue, 'in_progress', verification, `QA rejected fix. ${verification.comment}`);
        }}>Reject &amp; reopen</button><button className="button button-primary">Pass verification</button></div></form></Modal>}
        {selectedIssue && <IssueDetailsDialog issue={selectedIssue} team={team} releases={releases} onEdit={admin || (role === 'developer' && [selectedIssue.reporter?._id, selectedIssue.assignee?._id].includes(user.id)) ? () => { setEditing(selectedIssue); setSelectedIssue(null); } : null} admin={admin} onClose={() => setSelectedIssue(null)} onComment={addComment} onAssign={assignIssue} />}
    </div>
  );
}

function Metric({ label, value, icon, foot, danger }) {
  return <article className={`metric-card ${danger ? 'metric-danger' : ''}`}><div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div><strong>{value}</strong><small>{foot}</small></article>;
}

function DistributionRow({ label, value, total, color }) {
  const width = total ? Math.max(value ? 2 : 0, (value / total) * 100) : 0;
  return <div className="distribution-row"><div><span>{label}</span><b>{value}</b></div><div className="distribution-track"><i className={color} style={{ width: `${width}%` }} /></div></div>;
}

function Toolbar({ sort, setSort, search, setSearch, severity, setSeverity }) {
  return <div className="toolbar"><select aria-label="Sort issues" value={sort} onChange={event => setSort(event.target.value)}><option value="updated">Recently updated</option><option value="risk">Highest risk</option><option value="priority">Priority</option></select><label className="search-field"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search issues..." /></label><select aria-label="Filter by severity" value={severity} onChange={(event) => setSeverity(event.target.value)}><option value="all">All severities</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></div>;
}

function IssueTable({ issues, onStatus, onVerify, onOpen }) {
  if (!issues.length) return <EmptyState title="No issues match" text="Try changing your search or filters, or report a new issue." />;
  return <div className="table-scroll"><table className="issue-table"><thead><tr><th>Issue</th><th>Status</th><th>Severity</th><th>Risk</th><th>Assignee</th><th>Updated</th><th /></tr></thead><tbody>{issues.map((issue) => <tr key={issue._id}><td><button className="issue-title" onClick={() => onOpen?.(issue)}><span className="issue-key">{issue.key}</span><b>{issue.title}</b></button>{issue.module && <small className="table-subtitle">{issue.module}</small>}</td><td><StatusBadge status={issue.status} /></td><td><SeverityBadge severity={issue.severity} /></td><td><RiskBadge risk={issue.risk} /></td><td>{issue.assignee?.name || <span className="muted">Unassigned</span>}</td><td>{new Date(issue.updatedAt).toLocaleDateString()}</td><td>{onStatus && <StatusAction issue={issue} onStatus={onStatus} onVerify={onVerify} />}</td></tr>)}</tbody></table></div>;
}

function StatusAction({ issue, onStatus, onVerify }) {
  const next = {
    open: 'in_progress',
    in_progress: 'ready_for_qa',
    ready_for_qa: 'testing',
    testing: 'resolved',
    resolved: 'closed',
  }[issue.status];
  if (!next) return null;
  if (next === 'resolved' && onVerify) {
    return <button className="button button-small button-quiet" onClick={() => onVerify(issue)}>Record QA checks →</button>;
  }
  return <button className="button button-small button-quiet" onClick={() => onStatus(issue, next)}>{STATUSES.find((status) => status.key === next)?.label} →</button>;
}

function IssueCard({ issue, onStatus, onVerify, onOpen }) {
  return <article className="issue-card" draggable onDragStart={event => event.dataTransfer.setData('text/plain', issue._id)}><button className="issue-card-open" onClick={() => onOpen(issue)}><div className="issue-card-meta"><span className="issue-key">{issue.key}</span><SeverityBadge severity={issue.severity} /></div><h3>{issue.title}</h3>{issue.description && <p>{issue.description}</p>}</button><div className="issue-card-footer"><span className="priority-tag">{issue.priority}</span><RiskBadge risk={issue.risk} /><span className="assignee-avatar" title={issue.assignee?.name || 'Unassigned'}>{issue.assignee?.name?.slice(0, 1).toUpperCase() || '—'}</span></div><StatusAction issue={issue} onStatus={onStatus} onVerify={onVerify} /></article>;
}

function RiskBadge({ risk }) {
  if (!risk) return <span className="risk-tag">Risk —</span>;
  return <span className={`risk-tag risk-${risk.category}`} title={`Risk score ${risk.score}/100`}>Risk {risk.score}</span>;
}

function StatusBadge({ status }) {
  const label = STATUSES.find((item) => item.key === status)?.label || status;
  return <span className={`status-badge status-${status}`}>{label}</span>;
}

function SeverityBadge({ severity }) {
  return <span className={`severity-badge severity-${severity}`}>{severity}</span>;
}

function EmptyState({ title, text, action, onAction }) {
  return <div className="empty-state"><span className="empty-icon">◌</span><h3>{title}</h3><p>{text}</p>{action && <button className="button button-secondary" onClick={onAction}>{action}</button>}</div>;
}

function Modal({ title, onClose, children }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading"><div className="modal-heading"><h2 id="modal-heading">{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}>×</button></div>{children}</section></div>;
}

function IssueDetailsDialog({ issue, team, releases, onEdit, admin, onClose, onComment, onAssign }) {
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
      <div className="issue-detail-meta"><StatusBadge status={issue.status} /><SeverityBadge severity={issue.severity} /><RiskBadge risk={issue.risk} /><span className="priority-tag">{issue.priority}</span></div>
      <div className="issue-detail-section"><h3>Description</h3><p>{issue.description}</p></div>
      {issue.stepsToReproduce && <DetailField label="Steps to reproduce" value={issue.stepsToReproduce} />}
      {issue.expectedResult && <DetailField label="Expected result" value={issue.expectedResult} />}
      {issue.actualResult && <DetailField label="Actual result" value={issue.actualResult} />}
      <div className="issue-detail-columns"><DetailField label="Reported by" value={issue.reporter?.name || 'Unknown'} /><DetailField label="Assigned to" value={issue.assignee?.name || 'Unassigned'} /></div>
      <DetailField label="Module · impact · release" value={[issue.module || 'Unspecified', issue.userImpact, releases.find(r => r._id === issue.release)?.version || 'No release'].join(' · ')} />
      {issue.risk && <DetailField label="Risk contributions" value={Object.entries(issue.risk.factors).map(([name, factor]) => name + ' +' + factor.contribution).join(' · ')} />}
      {issue.fixDescription && <DetailField label="Fix" value={issue.fixDescription} />}
      {issue.verificationHistory?.map(result => <DetailField key={result._id} label={result.passed ? 'QA passed' : 'QA rejected'} value={result.comment || result.verifier?.name} />)}
      {onEdit && ['open','in_progress'].includes(issue.status) && <button className="button button-secondary" onClick={onEdit}>Edit issue</button>}
      {admin && ['open','in_progress'].includes(issue.status) && <label className="assign-field">Assign to<select value={issue.assignee?._id || ''} onChange={(event) => onAssign(issue._id, event.target.value)}><option value="">Unassigned</option>{team.filter((member) => member.role === 'developer').map((member) => <option value={member.user.id} key={member.user.id}>{member.user.name} · Developer</option>)}</select></label>}
      {issue.verification && <div className="gate-summary"><b>QA quality gates</b><span>{['testCaseCreated', 'testPassed', 'regressionPassed', 'documentationUpdated'].filter((key) => issue.verification[key]).length}/4 complete</span></div>}
      <section className="issue-detail-section"><h3>Discussion</h3>{issue.comments?.length ? <div className="comment-list">{issue.comments.map((comment) => <article className="comment" key={comment._id || `${comment.createdAt}-${comment.body}`}><b>{comment.author?.name || 'Team member'}</b><small>{new Date(comment.createdAt).toLocaleString()}</small><p>{comment.body}</p></article>)}</div> : <p className="muted">No comments yet.</p>}<form className="comment-form" onSubmit={submitComment}><textarea name="body" placeholder="Add a comment…" maxLength="3000" rows="2" required /><button className="button button-secondary" disabled={posting}>{posting ? 'Posting…' : 'Comment'}</button></form></section>
      {issue.activity?.length > 0 && <section className="issue-detail-section"><h3>Activity</h3><div className="activity-list">{issue.activity.slice().reverse().slice(0, 8).map((activity) => <p key={activity._id || `${activity.createdAt}-${activity.action}`}><b>{activity.actor?.name || 'Team member'}</b> {activity.action.replace('_', ' ')}{activity.toStatus && <> to <StatusBadge status={activity.toStatus} /></>} <small>{new Date(activity.createdAt).toLocaleDateString()}</small></p>)}</div></section>}
    </Modal>
  );
}

function DetailField({ label, value }) {
  return <div className="detail-field"><span>{label}</span><p>{value}</p></div>;
}

export default App;
