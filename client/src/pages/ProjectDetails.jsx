import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { addProjectMember, getProject, updateProject } from '../api/project.api.js';
import { useAuth } from '../hooks/useAuth.js';
import Alert from '../components/ui/Alert.jsx';
import FormField from '../components/ui/FormField.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ProjectForm from '../components/projects/ProjectForm.jsx';
import ProjectIssues from '../components/issues/ProjectIssues.jsx';
import { formatDate } from '../utils/format.js';
import { validateEmail } from '../utils/validation.js';

// Turns a failed load into a message: 403 and 404 (and a malformed ID, 400) are final,
// anything else can be retried.
function describeLoadError(error) {
  if (error.status === 403)
    return { title: 'No access', text: 'You are not a member of this project.', retry: false };
  if (error.status === 404 || error.status === 400)
    return { title: 'Project not found', text: 'This project does not exist.', retry: false };
  return { title: 'Could not load the project', text: error.message, retry: true };
}

function AddMemberForm({ projectId, onAdded }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setSuccess('');
    const found = validateEmail(email);
    setError(found);
    if (found) return;

    setSubmitting(true);
    try {
      const project = await addProjectMember(projectId, email.trim());
      onAdded(project);
      setSuccess(`Added ${email.trim()} to the project.`);
      setEmail('');
    } catch (err) {
      // 404: no such user, 409: already a member, 400: invalid email.
      setError(err.fieldErrors?.email ?? err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="add-member-form" onSubmit={handleSubmit} noValidate>
      <FormField
        label="Add a member by email"
        name="email"
        type="email"
        placeholder="teammate@example.com"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          setError('');
        }}
        error={error}
        hint="They need a DevPulse account first."
      />
      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? (
          <>
            <Spinner label="Adding member" /> Adding…
          </>
        ) : (
          'Add member'
        )}
      </button>
      <Alert variant="success">{success}</Alert>
    </form>
  );
}

export default function ProjectDetails() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setProject(null);
    setLoadError(null);
    setEditing(false);
    getProject(projectId, { signal: controller.signal })
      .then(setProject)
      .catch((err) => {
        if (!controller.signal.aborted) setLoadError(describeLoadError(err));
      });
    return () => controller.abort();
  }, [projectId, reloadKey]);

  async function handleUpdate(values) {
    setProject(await updateProject(projectId, values));
    setEditing(false);
  }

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

  if (!project) {
    return (
      <div className="state-box state-loading">
        <Spinner label="Loading project" /> Loading project…
      </div>
    );
  }

  // Only hides controls; the API enforces ownership on every request.
  const isOwner = project.owner.id === user.id;

  return (
    <div>
      <Link to="/projects" className="back-link">
        ← All projects
      </Link>

      {editing ? (
        <section className="card form-card">
          <h2 className="section-title">Edit project</h2>
          <ProjectForm
            initialValues={project}
            submitLabel="Save changes"
            busyLabel="Saving…"
            onSubmit={handleUpdate}
            onCancel={() => setEditing(false)}
          />
        </section>
      ) : (
        <header className="page-header page-header-row">
          <div className="project-heading">
            <h1 className="page-title">{project.name}</h1>
            <p className={project.description ? 'project-description' : 'project-description muted'}>
              {project.description || 'No description'}
            </p>
            <p className="project-card-meta">
              Owner: {project.owner.name} · Created {formatDate(project.createdAt)}
            </p>
          </div>
          {isOwner && (
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
              Edit project
            </button>
          )}
        </header>
      )}

      <ProjectIssues projectId={project.id} />

      <section className="card">
        <h2 className="section-title">Members ({project.members.length})</h2>
        <ul className="member-list">
          {project.members.map((member) => (
            <li key={member.id} className="member-row">
              <span className="avatar" aria-hidden="true">
                {member.name.charAt(0).toUpperCase()}
              </span>
              <span className="member-info">
                <span className="member-name">
                  {member.name}
                  {member.id === user.id && <span className="muted"> (you)</span>}
                </span>
                <span className="member-email">{member.email}</span>
              </span>
              {member.id === project.owner.id && <span className="badge badge-owner">Owner</span>}
            </li>
          ))}
        </ul>
        {isOwner && <AddMemberForm projectId={project.id} onAdded={setProject} />}
      </section>
    </div>
  );
}
