import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createProject, getProjects } from '../api/project.api.js';
import { useAuth } from '../hooks/useAuth.js';
import Alert from '../components/ui/Alert.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ProjectForm from '../components/projects/ProjectForm.jsx';
import { formatDate } from '../utils/format.js';

function ProjectCard({ project, isOwner }) {
  return (
    <Link to={`/projects/${project.id}`} className="project-card">
      <div className="project-card-header">
        <h2 className="project-card-title">{project.name}</h2>
        {isOwner && <span className="badge badge-owner">Owner</span>}
      </div>
      <p className={project.description ? 'project-card-description' : 'project-card-description muted'}>
        {project.description || 'No description'}
      </p>
      <p className="project-card-meta">
        Owner: {project.owner.name} · {project.members.length}{' '}
        {project.members.length === 1 ? 'member' : 'members'} · Created {formatDate(project.createdAt)}
      </p>
    </Link>
  );
}

export default function Projects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [creating, setCreating] = useState(false);

  // Fetched once per visit (and on Retry); leaving the page cancels an in-flight request.
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    getProjects({ signal: controller.signal })
      .then(setProjects)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [reloadKey]);

  async function handleCreate(values) {
    const project = await createProject(values);
    // The list is sorted by most recent update, so the new project goes first.
    setProjects((current) => [project, ...(current ?? [])]);
    setCreating(false);
  }

  const retry = () => {
    setProjects(null);
    setReloadKey((key) => key + 1);
  };

  return (
    <div>
      <header className="page-header page-header-row">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="muted">Projects you own or have been added to.</p>
        </div>
        {!creating && projects && (
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            New project
          </button>
        )}
      </header>

      {creating && (
        <section className="card form-card">
          <h2 className="section-title">New project</h2>
          <ProjectForm
            submitLabel="Create project"
            busyLabel="Creating…"
            onSubmit={handleCreate}
            onCancel={() => setCreating(false)}
          />
        </section>
      )}

      {error ? (
        <div className="state-box">
          <Alert>Could not load your projects. {error}</Alert>
          <button type="button" className="btn btn-secondary" onClick={retry}>
            Try again
          </button>
        </div>
      ) : !projects ? (
        <div className="state-box state-loading">
          <Spinner label="Loading projects" /> Loading projects…
        </div>
      ) : projects.length === 0 ? (
        !creating && (
          <div className="card empty-state">
            <h2 className="section-title">No projects yet</h2>
            <p className="muted">
              Create a project to start tracking issues, or ask a teammate to add you to theirs.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              Create your first project
            </button>
          </div>
        )
      ) : (
        <div className="project-grid">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} isOwner={project.owner.id === user.id} />
          ))}
        </div>
      )}
    </div>
  );
}
