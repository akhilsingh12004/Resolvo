import { useCallback, useMemo, useState } from 'react';
import './App.css';

import { api } from './services/api.js';
import { Sidebar } from './Sidebar.jsx';
import { AuthScreen, Logo } from './AuthScreen.jsx';
import { ProjectDialog, IssueDialog, MemberDialog, ReleaseDialog } from './Forms.jsx';
import { IssuePage } from './IssueViews.jsx';
import { IssueDetailsDialog } from './IssueDetailsDialog.jsx';
import { StatusDialog } from './StatusDialog.jsx';
import { STATUSES, destinations, dialogFor, canReportIssue } from './issueActions.js';
import { Analytics } from './Analytics.jsx';

import { Overview } from './Overview.jsx';
import { useWorkspace } from './useWorkspace.js';
import { ProjectsPage, TeamPage, ReleasesPage } from './ProjectPages.jsx';

function App() {
  const [session, reset] = useState(0);
  const resetSession = useCallback(() => reset((value) => value + 1), []);
  return <Workspace key={session} reset={resetSession} />;
}

function Workspace({ reset }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('resolvo-token'));
  const [page, setPage] = useState('Overview');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [showReleaseForm, setShowReleaseForm] = useState(false);
  const [statusAction, setStatusAction] = useState(null);
  const [revision, setRevision] = useState(0);
  const [sort, setSort] = useState('updated');
  const [editing, setEditing] = useState(null);
  const [projectEdit, setProjectEdit] = useState(false);
  const [releaseEdit, setReleaseEdit] = useState(null);
  const refresh = () => setRevision((value) => value + 1);
  const [selectedIssue, setSelectedIssue] = useState(null);

  const {
    user,
    setUser,
    projects,
    setProjects,
    activeProject,
    activeProjectId,
    projectPath,
    issues,
    issuesProjectId,
    releases,
    releaseReadiness,
    team,
    setTeamRows,
    setTeamProjectId,
    switchProject,
  } = useWorkspace(token, page, revision, setError, reset);
  const visibleIssues = useMemo(
    () =>
      issues
        .filter((issue) => {
          const matchesSearch = `${issue.key} ${issue.title} ${issue.description}`
            .toLowerCase()
            .includes(search.toLowerCase());
          return matchesSearch && (severityFilter === 'all' || issue.severity === severityFilter);
        })
        .sort((a, b) =>
          sort === 'risk'
            ? b.risk.score - a.risk.score
            : sort === 'priority'
              ? a.priority.localeCompare(b.priority)
              : 0,
        ),
    [issues, search, severityFilter, sort],
  );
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

  async function signOutAll() {
    if (!window.confirm('Sign out of all devices, including this one?')) return;
    try {
      await api('/auth/logout-all', { token, method: 'POST' });
      sessionStorage.removeItem('resolvo-token');
      reset();
    } catch (err) {
      setError(err.message);
    }
  }

  async function changeProjectStatus(project) {
    const restore = project.status === 'archived';
    const action = restore ? 'Reactivate' : 'Archive';
    if (
      !window.confirm(
        action + ' ' + project.name + '?' + (restore ? '' : ' It will be read-only until reactivated.'),
      )
    )
      return;
    setError('');
    setNotice('');
    try {
      await api('/projects/' + project._id, {
        token,
        ...(restore ? { method: 'PATCH', body: JSON.stringify({ status: 'active' }) } : { method: 'DELETE' }),
      });
      setProjects((current) =>
        current.map((item) =>
          item._id === project._id ? { ...item, status: restore ? 'active' : 'archived' } : item,
        ),
      );
      refresh();
      setNotice(project.name + (restore ? ' reactivated' : ' archived'));
    } catch (err) {
      setError(err.message);
    }
  }

  function selectProject(id) {
    switchProject(id);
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
      payload.modules = payload.modules
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean);
      const project = await api(projectEdit ? projectPath : '/projects', {
        token,
        method: projectEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      setProjects((current) => [project, ...current.filter((item) => item._id !== project._id)]);
      selectProject(project._id);
      setProjectEdit(false);
      setShowProjectForm(false);
      setNotice(projectEdit ? 'Project updated' : 'Project created');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function createIssue(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const path = projectPath + '/issues' + (editing ? '/' + editing._id : '');
      const issue = await api(path, {
        token,
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify(Object.fromEntries(form)),
      });
      refresh();
      setEditing(null);
      setShowIssueForm(false);
      setNotice(
        editing
          ? 'Issue updated'
          : issue.potentialDuplicates?.length
            ? `${issue.key} created. Potential matches: ${issue.potentialDuplicates.map((match) => `${match.key} (${match.similarity}%)`).join(', ')}`
            : `${issue.key} created`,
      );
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function saveStatus(issue, payload) {
    await api(projectPath + '/issues/' + issue._id + '/status', {
      token,
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setStatusAction(null);
    refresh();
    setNotice(issue.key + ' moved to ' + STATUSES.find((item) => item.key === payload.status).label);
  }

  function changeStatus(issue, target) {
    setError('');
    if (!destinations(issue, access).includes(target)) {
      setError('This move is unavailable for your role or the current issue status.');
      return;
    }
    const kind = dialogFor(issue.status, target);
    if (kind) {
      setSelectedIssue(null);
      setStatusAction({ issue, target, kind });
      return;
    }
    saveStatus(issue, { status: target }).catch((err) => setError(err.message));
  }

  async function addMember(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const updated = await api(`${projectPath}/members`, {
        token,
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      setProjects((current) => current.map((item) => (item._id === updated._id ? updated : item)));
      refresh();
      setShowMemberForm(false);
      setNotice('Team member added');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function createRelease(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const payload = Object.fromEntries(form);
      payload.ciPassed = payload.ciPassed === '' ? null : payload.ciPassed === 'true';
      const release = await api(projectPath + '/releases' + (releaseEdit ? '/' + releaseEdit._id : ''), {
        token,
        method: releaseEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      refresh();
      setReleaseEdit(null);
      setShowReleaseForm(false);
      setNotice(`Release ${release.version} saved`);
      setPage('Releases');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeMember(memberId) {
    try {
      await api(`${projectPath}/members/${memberId}`, { token, method: 'DELETE' });
      setTeamRows((current) => current.filter((member) => member.user.id !== memberId));
      refresh();
      setNotice('Team member removed');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function openIssue(issue) {
    setSelectedIssue(issue);
    try {
      const [details, members] = await Promise.all([
        api(`${projectPath}/issues/${issue._id}`, { token }),
        api(`${projectPath}/team`, { token }),
      ]);
      setSelectedIssue((current) => (current?._id === details._id ? details : current));
      setTeamRows(members.members);
      setTeamProjectId(activeProjectId);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function addComment(issueId, body) {
    try {
      await api(`${projectPath}/issues/${issueId}/comments`, {
        token,
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      setSelectedIssue(await api(`${projectPath}/issues/${issueId}`, { token }));
      setNotice('Comment added');
      return true;
    } catch (requestError) {
      setError(requestError.message);
    }
    return false;
  }

  async function assignIssue(issueId, assignee) {
    try {
      await api(`${projectPath}/issues/${issueId}`, {
        token,
        method: 'PATCH',
        body: JSON.stringify({ assignee }),
      });
      refresh();
      setSelectedIssue(await api(`${projectPath}/issues/${issueId}`, { token }));
      setNotice('Issue assignment updated');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (!token) return <AuthScreen onAuthenticated={authenticated} />;

  const issueCount = issues.length;
  const role = activeProject?.members?.find((member) => (member.user?._id || member.user) === user?.id)?.role;
  const archived = activeProject?.status === 'archived';
  const admin = role === 'admin' && !archived;
  const canReport = canReportIssue(role, archived);
  const access = { role, userId: user?.id, archived };
  const reportButton = (
    <button className="button button-primary" onClick={() => setShowIssueForm(true)} disabled={!canReport}>
      ＋ Report issue
    </button>
  );

  if (token && !user && error)
    return (
      <main role="alert">
        {error} <button onClick={refresh}>Retry</button> <button onClick={signOut}>Sign out</button>
      </main>
    );
  if (token && !user)
    return (
      <main className="loading-screen">
        <Logo />
        <p>Loading your workspace…</p>
      </main>
    );

  return (
    <div className="app-shell">
      <Sidebar
        user={user}
        page={page}
        projects={projects}
        activeProject={activeProject}
        issueCount={issueCount}
        onNavigate={(label) => {
          setPage(label);
          setError('');
          setNotice('');
        }}
        onCreate={() => setShowProjectForm(true)}
        selectProject={selectProject}
        signOut={signOut}
        signOutAll={signOutAll}
      />
      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Workspace</span>
            <span>/</span>
            <strong>{page}</strong>
          </div>
          <div className="topbar-actions">
            <button className="button button-quiet" onClick={refresh}>
              Refresh
            </button>
            <span className="avatar-button" title={user?.email}>
              {user?.name?.slice(0, 1).toUpperCase()}
            </span>
          </div>
        </header>

        <div className="content-area">
          {error && (
            <div role="alert" className="error-overlay">
              <button onClick={() => setError('')}>{error} · Dismiss</button>
            </div>
          )}
          {notice && (
            <div className="alert alert-success" role="status">
              <span>{notice}</span>
              <button onClick={() => setNotice('')}>Dismiss</button>
            </div>
          )}
          {page === 'Overview' && (
            <Overview
              user={user}
              activeProject={activeProject}
              projects={projects}
              admin={admin}
              issues={issues}
              loading={activeProject && issuesProjectId !== activeProjectId}
              reportButton={reportButton}
              selectProject={selectProject}
              openIssue={openIssue}
              onProjectEdit={() => setProjectEdit(true)}
              onViewAll={() => setPage('Issues')}
              onCreate={() => (activeProject ? setShowIssueForm(true) : setShowProjectForm(true))}
              canReport={canReport}
            />
          )}
          {page === 'Projects' && (
            <ProjectsPage
              userId={user.id}
              onChangeStatus={changeProjectStatus}
              projects={projects}
              onCreate={() => setShowProjectForm(true)}
              onSelect={(id) => {
                selectProject(id);
                setPage('Overview');
              }}
            />
          )}
          {['Issues', 'My issues', 'Board'].includes(page) && (
            <IssuePage
              page={page}
              project={activeProject}
              access={access}
              issues={page === 'My issues' ? myIssues : visibleIssues}
              loading={activeProject && issuesProjectId !== activeProjectId}
              filters={{
                sort,
                setSort,
                search,
                setSearch,
                severity: severityFilter,
                setSeverity: setSeverityFilter,
              }}
              onOpen={openIssue}
              onStatus={changeStatus}
              reportButton={reportButton}
            />
          )}
          {page === 'Analytics' && <Analytics activeProject={activeProject} issues={issues} />}
          {page === 'Team' && (
            <TeamPage
              activeProject={activeProject}
              team={team}
              user={user}
              admin={admin}
              onAdd={() => setShowMemberForm(true)}
              removeMember={removeMember}
            />
          )}
          {page === 'Releases' && (
            <ReleasesPage
              activeProject={activeProject}
              admin={admin}
              releaseReadiness={releaseReadiness}
              onCreate={() => setShowReleaseForm(true)}
              onEdit={setReleaseEdit}
            />
          )}
        </div>
      </main>

      {(showProjectForm || projectEdit) && (
        <ProjectDialog
          activeProject={activeProject}
          projectEdit={projectEdit}
          onClose={() => {
            setShowProjectForm(false);
            setProjectEdit(false);
          }}
          onSubmit={createProject}
        />
      )}
      {canReport && (showIssueForm || editing) && (
        <IssueDialog
          editing={editing}
          activeProject={activeProject}
          releases={releases}
          admin={admin}
          onClose={() => {
            setShowIssueForm(false);
            setEditing(null);
          }}
          onSubmit={createIssue}
        />
      )}
      {statusAction && (
        <StatusDialog
          action={statusAction}
          issues={issues}
          onClose={() => setStatusAction(null)}
          onSave={saveStatus}
        />
      )}
      {showMemberForm && (
        <MemberDialog
          onClose={() => {
            setShowMemberForm(false);
          }}
          onSubmit={addMember}
        />
      )}
      {(showReleaseForm || releaseEdit) && (
        <ReleaseDialog
          releaseEdit={releaseEdit}
          onClose={() => {
            setShowReleaseForm(false);
            setReleaseEdit(null);
          }}
          onSubmit={createRelease}
        />
      )}
      {selectedIssue && (
        <IssueDetailsDialog
          issue={selectedIssue}
          issues={issues}
          onDismissIssue={admin ? () => changeStatus(selectedIssue, 'closed') : null}
          team={team}
          archived={archived}
          releases={releases}
          onEdit={
            admin ||
            (!archived &&
              role === 'developer' &&
              [selectedIssue.reporter?._id, selectedIssue.assignee?._id].includes(user.id))
              ? () => {
                  setEditing(selectedIssue);
                  setSelectedIssue(null);
                }
              : null
          }
          admin={admin}
          onClose={() => setSelectedIssue(null)}
          onComment={addComment}
          onAssign={assignIssue}
        />
      )}
    </div>
  );
}

export default App;
