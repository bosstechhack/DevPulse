import { useState } from 'react';
import FormField from '../ui/FormField.jsx';
import Alert from '../ui/Alert.jsx';
import Spinner from '../ui/Spinner.jsx';
import { PROJECT_DESCRIPTION_MAX, validateProject } from '../../utils/validation.js';

// Shared by "New project" and "Edit project". onSubmit receives the trimmed values and should
// throw the ApiError on failure so its message and field errors can be shown here.
export default function ProjectForm({ initialValues, submitLabel, busyLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: initialValues?.name ?? '',
    description: initialValues?.description ?? '',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const found = validateProject(form);
    setErrors(found);
    setApiError('');
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({ name: form.name.trim(), description: form.description.trim() });
    } catch (error) {
      setApiError(error.message);
      setErrors(error.fieldErrors ?? {});
      setSubmitting(false);
    }
  }

  return (
    <form className="form form-compact" onSubmit={handleSubmit} noValidate>
      <Alert>{apiError}</Alert>
      <FormField
        label="Project name"
        name="name"
        value={form.name}
        onChange={update}
        error={errors.name}
        autoFocus
      />
      <FormField
        label="Description (optional)"
        name="description"
        multiline
        rows={3}
        value={form.description}
        onChange={update}
        error={errors.description}
        hint={`${form.description.trim().length}/${PROJECT_DESCRIPTION_MAX} characters`}
      />
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? (
            <>
              <Spinner label={busyLabel} /> {busyLabel}
            </>
          ) : (
            submitLabel
          )}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
      </div>
    </form>
  );
}
