import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api/dashboard.api.js';
import { useAuth } from '../hooks/useAuth.js';
import Alert from '../components/ui/Alert.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { PriorityBadge, StatusBadge, TypeBadge } from '../components/ui/Badge.jsx';
import { PRIORITIES, PRIORITY_LABELS, formatDate } from '../utils/format.js';

function StatCard({ label, value, tone }) {
  return (
    <div className={`stat-card${tone ? ` stat-card-${tone}` : ''}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  );
}

function PrioritySummary({ counts, total }) {
  return (
    <section className="card">
      <h2 className="section-title">Issues by priority</h2>
      <ul className="priority-list">
        {PRIORITIES.map((priority) => {
          const count = counts[priority] ?? 0;
          const percent = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <li key={priority} className="priority-row">
              <span className="priority-name">{PRIORITY_LABELS[priority]}</span>
              <span
                className="priority-bar"
                role="img"
                aria-label={`${count} of ${total} issues are ${PRIORITY_LABELS[priority]} priority`}
              >
                <span
                  className={`priority-bar-fill priority-fill-${priority.toLowerCase()}`}
                  style={{ width: `${percent}%` }}
                />
              </span>
              <span className="priority-count">{count}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function RecentIssues({ issues }) {
  return (
    <section className="card">
      <h2 className="section-title">Recent issues</h2>
      {issues.length === 0 ? (
        <p className="empty-text">No issues yet. New issues in your projects will show up here.</p>
      ) : (
        <ul className="issue-list">
          {issues.map((issue) => (
            <li key={issue.id} className="issue-row">
              <div className="issue-main">
                <Link to={`/issues/${issue.id}`} className="issue-title issue-link">
                  {issue.title}
                </Link>
                <span className="issue-meta">
                  {issue.project.name} · {formatDate(issue.createdAt)}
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
      )}
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  // Fetched once per visit (and on Retry); leaving the page cancels an in-flight request.
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    dashboardApi
      .get({ signal: controller.signal })
      .then(setData)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [reloadKey]);

  const retry = useCallback(() => {
    setData(null);
    setReloadKey((key) => key + 1);
  }, []);

  return (
    <div className="dashboard">
      <header className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="muted">Welcome back, {user.name}. Here is what is happening in your projects.</p>
      </header>

      {error ? (
        <div className="state-box">
          <Alert>Could not load the dashboard. {error}</Alert>
          <button type="button" className="btn btn-secondary" onClick={retry}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <div className="state-box state-loading">
          <Spinner label="Loading dashboard" /> Loading dashboard…
        </div>
      ) : data.totalProjects === 0 ? (
        <div className="card empty-state">
          <h2 className="section-title">No projects yet</h2>
          <p className="muted">
            Create a project or ask a teammate to add you to one. Your issue counts will appear here.
          </p>
          <Link to="/projects" className="btn btn-primary">
            Go to projects
          </Link>
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <StatCard label="Total projects" value={data.totalProjects} />
            <StatCard label="Total issues" value={data.totalIssues} />
            <StatCard label="Open" value={data.issuesByStatus.OPEN} tone="open" />
            <StatCard label="In progress" value={data.issuesByStatus.IN_PROGRESS} tone="in-progress" />
            <StatCard label="Resolved" value={data.issuesByStatus.RESOLVED} tone="resolved" />
          </div>
          <div className="dashboard-columns">
            <RecentIssues issues={data.recentIssues} />
            <PrioritySummary counts={data.issuesByPriority} total={data.totalIssues} />
          </div>
        </>
      )}
    </div>
  );
}
