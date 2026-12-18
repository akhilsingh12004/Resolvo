import { useState } from 'react';
import { Modal } from './Shared.jsx';

const checks = [
  ['testCaseCreated', 'Test case created'],
  ['testPassed', 'Test passed on fixed version'],
  ['regressionPassed', 'Regression check passed'],
  ['documentationUpdated', 'Release documentation updated'],
];

function Disposition({ issue, issues }) {
  const [resolution, setResolution] = useState('');
  const originals = issues.filter((candidate) => candidate._id !== issue._id);
  return (
    <>
      <p className="muted">This permanently closes the issue without counting it as a verified fix.</p>
      <label>
        Reason for closure
        <select
          name="resolution"
          required
          value={resolution}
          onChange={(event) => setResolution(event.target.value)}
        >
          <option value="">Choose a reason</option>
          <option value="duplicate" disabled={!originals.length}>
            Duplicate
          </option>
          <option value="wontfix">Won’t fix</option>
        </select>
      </label>
      {resolution === 'duplicate' && (
        <label>
          Original issue
          <select name="duplicateOf" defaultValue="" required>
            <option value="">Choose another issue in this project</option>
            {originals.map((original) => (
              <option key={original._id} value={original._id}>
                {original.key} · {original.title}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

export function StatusDialog({ action, issues, onClose, onSave }) {
  const { issue, kind, target } = action;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reject = kind === 'reject';
  const label = {
    fix: 'Submit for QA',
    verify: 'Pass verification',
    reject: 'Reject & reopen',
    disposition: 'Close issue',
  }[kind];

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = { status: target };
    if (kind === 'disposition') {
      payload.resolution = form.get('resolution');
      if (payload.resolution === 'duplicate') payload.duplicateOf = form.get('duplicateOf');
    } else if (kind === 'fix') {
      payload.fixDescription = form.get('fix').trim();
      if (!payload.fixDescription) return setError('Describe the fix.');
    } else {
      const comment = form.get('comment').trim();
      if (reject && !comment) return setError('Explain why the fix failed.');
      payload.verification = { comment };
      for (const [key] of checks) payload.verification[key] = form.has(key);
    }
    setBusy(true);
    try {
      await onSave(issue, payload);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={label + ' · ' + issue.key} onClose={() => !busy && onClose()}>
      <form className="form-stack" onSubmit={submit}>
        <strong>{issue.title}</strong>
        {kind === 'disposition' && <Disposition issue={issue} issues={issues} />}
        {kind === 'fix' && (
          <label>
            Fix description
            <textarea name="fix" required maxLength="3000" autoFocus />
          </label>
        )}
        {(reject || kind === 'verify') && (
          <>
            <p className="muted">Submitted fix · {issue.fixDescription}</p>
            {(kind === 'verify' || (reject && issue.status === 'testing')) &&
              checks.map(([key, text]) => (
                <label className="check-label" key={key}>
                  <input name={key} required={!reject} type="checkbox" />
                  {text}
                </label>
              ))}
            <label>
              {reject ? 'Rejection notes' : 'Verification notes'}
              <textarea name="comment" rows="3" maxLength="3000" required={reject} autoFocus={reject} />
            </label>
          </>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="button button-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy ? 'Saving…' : label}
          </button>
        </div>
      </form>
    </Modal>
  );
}
