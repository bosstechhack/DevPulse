import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getIssue, updateIssue, updateIssueAssignee, updateIssueStatus } from '../api/issue.api.js';
import { getProject } from '../api/project.api.js';
import { useAuth } from '../hooks/useAuth.js';
import Alert from '../components/ui/Alert.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { PriorityBadge, StatusBadge, TypeBadge } from '../components/ui/Badge.jsx';
import IssueForm from '../components/issues/IssueForm.jsx';
import { STATUS_LABELS, formatDate } from '../utils/format.js';

// 403 and 404 (and a malformed ID, 400) are final; anything else can be retried.
function describeLoadError(error) {
  if (error.status === 403)
    return { title: 'No access', text: 'You are not a member of the project this issue belongs to.', retry: false };
  if (error.status === 404 || error.status === 400)
    return { title: 'Issue not found', text: 'This issue does not exist.', retry: false };
  return { title: 'Could not load the issue', text: error.message, retry: true };
}

// A select plus a Save button; used for the assignee (owner) and status (assignee) controls.
function QuickUpdate({ label, value, options, onSave }) {
  const [selected, setSelected] = useState(value);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => setSelected(value), [value]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving || selected === value) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      setSuccess(await onSave(selected));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="quick-update" onSubmit={handleSubmit}>
      <label className="filter">
        <span>{label}</span>
        <select
          className="input input-sm"
          value={selected}
          onChange={(event) => {
            setSelected(event.target.value);
            setError('');
            setSuccess('');
          }}
          disabled={saving}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn btn-secondary btn-sm" disabled={saving || selected === value}>
        {saving ? (
          <>
            <Spinner label="Saving" /> Saving…
          </>
        ) : (
          'Save'
        )}
      </button>
      <Alert>{error}</Alert>
      <Alert variant="success">{success}</Alert>
    </form>
  );
}

export default function IssueDetails() {
  const { issueId } = useParams();
  const { user } = useAuth();
  const [issue, setIssue] = useState(null);
  const [project, setProject] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  // Message from the last action the server refused (403), shown above the refreshed page.
  const [forbiddenNotice, setForbiddenNotice] = useState('');

  // The issue carries only its project ID; the project gives its name, owner and members.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setIssue(null);
    setProject(null);
    setLoadError(null);
    setEditing(false);
    setForbiddenNotice('');
    getIssue(issueId, { signal })
      .then(async (loaded) => {
        const parent = await getProject(loaded.project, { signal });
        setIssue(loaded);
        setProject(parent);
      })
      .catch((err) => {
        if (!signal.aborted) setLoadError(describeLoadError(err));
      });
    return () => controller.abort();
  }, [issueId, reloadKey]);

  if (loadError) {
    return (
      <div className="state-box">
        <h1 className="page-title">{loadError.title}</h1>
        <Alert>{loadError.text}</Alert>
        <div className="form-actions">
          {loadError.retry && (
            <button type="button" className="btn btn-secondary" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </button>
          )}
          <Link to="/projects" className="btn btn-secondary">
            Back to projects
          </Link>
        </div>
      </div>
    );
  }

  if (!issue || !project) {
    return (
      <div className="state-box state-loading">
        <Spinner label="Loading issue" /> Loading issue…
      </div>
    );
  }

  // These only decide which controls to show; the API checks every request itself.
  const isOwner = project.owner.id === user.id;
  const canEdit = isOwner || issue.reporter?.id === user.id;
  const isAssignee = issue.assignee?.id === user.id;

  // A 403 means the permissions this page was drawn with are out of date (for example, the
  // issue was reassigned elsewhere). Reload the issue and project so the controls match the
  // server again, then rethrow so the control that failed still shows its error.
  async function refreshAfterForbidden(error) {
    if (error.status !== 403) return;
    setForbiddenNotice(error.message);
    try {
      const latest = await getIssue(issueId);
      const parent = await getProject(latest.project);
      setIssue(latest);
      setProject(parent);
    } catch (err) {
      setLoadError(describeLoadError(err));
    }
  }

  const guarded =
    (action) =>
    async (...args) => {
      setForbiddenNotice('');
      try {
        return await action(...args);
      } catch (error) {
        await refreshAfterForbidden(error);
        throw error;
      }
    };

  const handleEdit = guarded(async (values) => {
    setIssue(await updateIssue(issue.id, values));
    setEditing(false);
  });

  const handleAssign = guarded(async (assigneeId) => {
    const updated = await updateIssueAssignee(issue.id, assigneeId || null);
    setIssue(updated);
    return updated.assignee ? `Assigned to ${updated.assignee.name}.` : 'Issue unassigned.';
  });

  const handleStatus = guarded(async (status) => {
    const updated = await updateIssueStatus(issue.id, status);
    setIssue(updated);
    return `Status changed to ${STATUS_LABELS[updated.status]}.`;
  });

  const assigneeOptions = [
    { value: '', label: 'Unassigned' },
    ...project.members.map((member) => ({
      value: member.id,
      label: member.id === user.id ? `${member.name} (you)` : member.name,
    })),
  ];
  const statusOptions = Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }));
  const hasActions = isOwner || isAssignee;

  return (
    <div>
      <Link to={`/projects/${project.id}`} className="back-link">
        ← {project.name}
      </Link>

      {forbiddenNotice && (
        <div className="page-notice">
          <Alert>{`${forbiddenNotice} This page has been refreshed with the latest details.`}</Alert>
        </div>
      )}

      {editing && canEdit ? (
        <section className="card form-card">
          <h2 className="section-title">Edit issue</h2>
          <IssueForm
            initialValues={issue}
            submitLabel="Save changes"
            busyLabel="Saving…"
            onSubmit={handleEdit}
            onCancel={() => setEditing(false)}
          />
        </section>
      ) : (
        <header className="page-header page-header-row">
          <div className="project-heading">
            <h1 className="page-title issue-heading">{issue.title}</h1>
            <div className="issue-badges issue-badges-start">
              <TypeBadge type={issue.type} />
              <PriorityBadge priority={issue.priority} />
              <StatusBadge status={issue.status} />
            </div>
          </div>
          {canEdit && (
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
              Edit issue
            </button>
          )}
        </header>
      )}

      <div className="issue-layout">
        <section className="card">
          <h2 className="section-title">Description</h2>
          <p className={issue.description ? 'issue-description' : 'issue-description muted'}>
            {issue.description || 'No description'}
          </p>
        </section>

        <aside className="issue-side">
          <section className="card">
            <h2 className="section-title">Details</h2>
            <dl className="detail-list">
              <dt>Project</dt>
              <dd>
                <Link to={`/projects/${project.id}`}>{project.name}</Link>
              </dd>
              <dt>Reporter</dt>
              <dd>{issue.reporter?.name ?? 'Unknown'}</dd>
              <dt>Assignee</dt>
              <dd>{issue.assignee?.name ?? <span className="muted">Unassigned</span>}</dd>
              <dt>Created</dt>
              <dd>{formatDate(issue.createdAt)}</dd>
              <dt>Updated</dt>
              <dd>{formatDate(issue.updatedAt)}</dd>
            </dl>
          </section>

          {hasActions && (
            <section className="card">
              <h2 className="section-title">Actions</h2>
              {isOwner && (
                <QuickUpdate
                  label="Assignee"
                  value={issue.assignee?.id ?? ''}
                  options={assigneeOptions}
                  onSave={handleAssign}
                />
              )}
              {isAssignee && (
                <QuickUpdate label="Status" value={issue.status} options={statusOptions} onSave={handleStatus} />
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
