import { Modal } from './Shared.jsx';
import { IssueFields } from './Workflow.jsx';

export function ProjectDialog({ onClose, onSubmit, activeProject, projectEdit }) {
  return (
    <Modal title={projectEdit ? 'Edit project' : 'Create a project'} onClose={onClose}>
      <form className="form-stack" onSubmit={onSubmit}>
        <label>
          Project name
          <input
            name="name"
            required
            maxLength="200"
            defaultValue={projectEdit ? activeProject.name : ''}
            autoFocus
          />
        </label>
        <label>
          Description
          <textarea
            name="description"
            rows="3"
            maxLength="1000"
            defaultValue={projectEdit ? activeProject.description : ''}
          />
        </label>
        <label>
          Modules (comma separated)
          <input name="modules" defaultValue={projectEdit ? activeProject.modules.join(', ') : ''} />
        </label>
        <button className="button button-primary">{projectEdit ? 'Save changes' : 'Create project'}</button>
      </form>
    </Modal>
  );
}

export function IssueDialog({ onClose, onSubmit, editing, activeProject, releases, admin }) {
  return (
    <Modal title={editing ? 'Edit issue' : 'Report an issue'} onClose={onClose}>
      <form className="form-stack" onSubmit={onSubmit}>
        <IssueFields issue={editing} modules={activeProject.modules} releases={releases} admin={admin} />
        <button className="button button-primary">{editing ? 'Save changes' : 'Create issue'}</button>
      </form>
    </Modal>
  );
}

export function MemberDialog({ onClose, onSubmit }) {
  return (
    <Modal title="Add a team member" onClose={onClose}>
      <form className="form-stack" onSubmit={onSubmit}>
        <label>
          Registered user email
          <input name="email" type="email" required autoFocus />
        </label>
        <label>
          Project role
          <select name="role">
            <option value="developer">Developer</option>
            <option value="qa_tester">QA Tester</option>
            <option value="admin">Project Admin</option>
          </select>
        </label>
        <p className="muted">Only registered accounts can be added.</p>
        <div className="modal-actions">
          <button type="button" className="button button-quiet" onClick={onClose}>
            Cancel
          </button>
          <button className="button button-primary">Add member</button>
        </div>
      </form>
    </Modal>
  );
}

export function ReleaseDialog({ onClose, onSubmit, releaseEdit }) {
  return (
    <Modal title={releaseEdit ? 'Edit release' : 'Create a release'} onClose={onClose}>
      <form className="form-stack" onSubmit={onSubmit}>
        <label>
          Version
          <input
            name="version"
            placeholder="1.0.0"
            required
            maxLength="40"
            disabled={!!releaseEdit}
            defaultValue={releaseEdit?.version}
          />
        </label>
        <label>
          Description
          <textarea name="description" rows="3" maxLength="3000" defaultValue={releaseEdit?.description} />
        </label>
        <div className="form-row">
          <label>
            Target date
            <input name="targetDate" type="date" defaultValue={releaseEdit?.targetDate?.slice(0, 10)} />
          </label>
          <label>
            Test coverage (%)
            <input
              name="coverage"
              type="number"
              min="0"
              max="100"
              step="0.1"
              defaultValue={releaseEdit?.coverage}
            />
          </label>
        </div>
        <label>
          Release CI pipeline
          <select name="ciPassed" defaultValue={String(releaseEdit?.ciPassed ?? '')}>
            <option value="">Unknown</option>
            <option value="true">Passed</option>
            <option value="false">Failed</option>
          </select>
        </label>
        <button className="button button-primary">{releaseEdit ? 'Save changes' : 'Create release'}</button>
      </form>
    </Modal>
  );
}
