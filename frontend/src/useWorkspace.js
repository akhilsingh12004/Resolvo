import { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from './services/api.js';
export function useWorkspace(token, page, revision, setError, reset) {
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [issueRows, setIssueRows] = useState([]);
  const [issuesProjectId, setIssuesProjectId] = useState('');
  const [releases, setReleases] = useState([]);
  const [releaseReadiness, setReleaseReadiness] = useState([]);
  const [teamRows, setTeamRows] = useState([]);
  const [teamProjectId, setTeamProjectId] = useState('');
  const [activeProjectId, setActiveProjectId] = useState('');

  const activeProject = projects.find((project) => project._id === activeProjectId) || projects[0];
  const projectPath = activeProject ? `/projects/${activeProject._id}` : '';
  const issues = useMemo(
    () => (issuesProjectId === activeProjectId ? issueRows : []),
    [issueRows, issuesProjectId, activeProjectId],
  );
  const team = teamProjectId === activeProjectId ? teamRows : [];

  const loadWorkspace = useCallback(
    async (authToken, signal) => {
      try {
        const [profile, projectList] = await Promise.all([
          api('/auth/me', { token: authToken }),
          api('/projects', { token: authToken }),
        ]);
        if (signal.aborted) return;
        setUser(profile.user);
        setProjects(projectList);
        setActiveProjectId((current) =>
          projectList.some((project) => project._id === current) ? current : projectList[0]?._id || '',
        );
      } catch (requestError) {
        if (signal.aborted) return;
        setError(requestError.message);
      }
    },
    [setError],
  );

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
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token, setError, activeProjectId, revision]);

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
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token, setError, activeProjectId, page, revision]);

  useEffect(() => {
    if (!token || !activeProjectId) return undefined;
    let cancelled = false;
    api(`/projects/${activeProjectId}/releases`, { token })
      .then(async (items) => {
        const readiness =
          page !== 'Releases'
            ? []
            : await Promise.all(
                items.map((item) =>
                  api(`/projects/${activeProjectId}/releases/${item._id}/readiness`, { token })
                    .then((result) => ({ ...result, release: item }))
                    .catch((requestError) => ({ release: item, error: requestError.message })),
                ),
              );
        if (!cancelled) {
          setReleases(items);
          setReleaseReadiness(readiness);
        }
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token, setError, activeProjectId, revision, page]);

  function switchProject(id) {
    setActiveProjectId(id);
    setReleaseReadiness([]);
    setReleases([]);
  }
  return {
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
  };
}
