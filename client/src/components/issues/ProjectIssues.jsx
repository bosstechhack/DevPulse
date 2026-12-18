import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createIssue, getProjectIssues } from '../../api/issue.api.js';
import Alert from '../ui/Alert.jsx';
import Spinner from '../ui/Spinner.jsx';
import { PriorityBadge, StatusBadge, TypeBadge } from '../ui/Badge.jsx';
import IssueForm from './IssueForm.jsx';
import { PRIORITY_LABELS, STATUS_LABELS, formatDate } from '../../utils/format.js';

function FilterSelect({ label, value, labels, onChange }) {
  return (
    <label className="filter">
      <span>{label}</span>
      <select className="input input-sm" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">All</option>
        {Object.entries(labels).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

// The Issues section of a project page: filters, list, and a "New issue" form for any member.
export default function ProjectIssues({ projectId }) {
  const [filters, setFilters] = useState({ status: '', priority: '' });
  const [issues, setIssues] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIssues(null);
    setError('');
    getProjectIssues(projectId, filters, { signal: controller.signal })
      .then(setIssues)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [projectId, filters, reloadKey]);

  async function handleCreate(values) {
    await createIssue(projectId, values);
    setCreating(false);
    // Reload so the new issue shows up only if it matches the current filters.
    setReloadKey((key) => key + 1);
  }

  const filtered = Boolean(filters.status || filters.priority);
  const setFilter = (name) => (value) => setFilters((current) => ({ ...current, [name]: value }));

  let body;
  if (error) {
    body = (
      <div className="state-inline">
        <Alert>{error}</Alert>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
          Try again
        </button>
      </div>
    );
  } else if (!issues) {
    body = (
      <div className="state-loading">
        <Spinner label="Loading issues" /> Loading issues…
      </div>
    );
  } else if (issues.length === 0) {
    body = (
      <p className="empty-text">
        {filtered ? 'No issues match these filters.' : 'No issues yet. Create the first one to start tracking work.'}
      </p>
    );
  } else {
    body = (
      <ul className="issue-list">
        {issues.map((issue) => (
          <li key={issue.id} className="issue-row">
            <div className="issue-main">
              <Link to={`/issues/${issue.id}`} className="issue-title issue-link">
                {issue.title}
              </Link>
              <span className="issue-meta">
                Reported by {issue.reporter?.name ?? 'Unknown'} · Assignee: {issue.assignee?.name ?? 'Unassigned'} ·{' '}
                {formatDate(issue.createdAt)}
              </span>
            </div>
            <div className="issue-badges">
              <TypeBadge type={issue.type} />
              <PriorityBadge priority={issue.priority} />
              <StatusBadge status={issue.status} />
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="card issues-card">
      <div className="section-header">
        <h2 className="section-title">Issues{issues ? ` (${issues.length})` : ''}</h2>
        {!creating && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>
            New issue
          </button>
        )}
      </div>

      {creating && (
        <div className="inline-form">
          <h3 className="subsection-title">New issue</h3>
          <IssueForm
            submitLabel="Create issue"
            busyLabel="Creating…"
            onSubmit={handleCreate}
            onCancel={() => setCreating(false)}
          />
        </div>
      )}

      <div className="filters">
        <FilterSelect label="Status" value={filters.status} labels={STATUS_LABELS} onChange={setFilter('status')} />
        <FilterSelect
          label="Priority"
          value={filters.priority}
          labels={PRIORITY_LABELS}
          onChange={setFilter('priority')}
        />
        {filtered && (
          <button type="button" className="btn btn-link btn-sm" onClick={() => setFilters({ status: '', priority: '' })}>
            Clear filters
          </button>
        )}
      </div>

      {body}
    </section>
  );
}
