import { useState } from 'react';
import FormField from '../ui/FormField.jsx';
import Alert from '../ui/Alert.jsx';
import Spinner from '../ui/Spinner.jsx';
import { PRIORITY_LABELS, TYPE_LABELS, toOptions } from '../../utils/format.js';
import { ISSUE_DESCRIPTION_MAX, validateIssue } from '../../utils/validation.js';

const TYPE_OPTIONS = toOptions(TYPE_LABELS);
const PRIORITY_OPTIONS = toOptions(PRIORITY_LABELS);

// Shared by "New issue" and "Edit issue": title, description, type and priority only.
// Project, reporter, assignee and status are never set here. onSubmit receives the trimmed
// values and should throw the ApiError on failure so its message and field errors show here.
export default function IssueForm({ initialValues, submitLabel, busyLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    title: initialValues?.title ?? '',
    description: initialValues?.description ?? '',
    type: initialValues?.type ?? 'TASK',
    priority: initialValues?.priority ?? 'MEDIUM',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // When editing, Save stays disabled until something actually differs from the saved issue
  // (compared after trimming, the same way the values are sent).
  const unchanged =
    Boolean(initialValues) &&
    form.title.trim() === initialValues.title &&
    form.description.trim() === (initialValues.description ?? '') &&
    form.type === initialValues.type &&
    form.priority === initialValues.priority;

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || unchanged) return;
    const found = validateIssue(form);
    setErrors(found);
    setApiError('');
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({ ...form, title: form.title.trim(), description: form.description.trim() });
    } catch (error) {
      setApiError(error.message);
      setErrors(error.fieldErrors ?? {});
      setSubmitting(false);
    }
  }

  return (
    <form className="form form-compact" onSubmit={handleSubmit} noValidate>
      <Alert>{apiError}</Alert>
      <FormField label="Title" name="title" value={form.title} onChange={update} error={errors.title} autoFocus />
      <FormField
        label="Description (optional)"
        name="description"
        multiline
        rows={4}
        value={form.description}
        onChange={update}
        error={errors.description}
        hint={`${form.description.trim().length}/${ISSUE_DESCRIPTION_MAX} characters`}
      />
      <div className="form-row">
        <FormField
          label="Type"
          name="type"
          options={TYPE_OPTIONS}
          value={form.type}
          onChange={update}
          error={errors.type}
        />
        <FormField
          label="Priority"
          name="priority"
          options={PRIORITY_OPTIONS}
          value={form.priority}
          onChange={update}
          error={errors.priority}
        />
      </div>
      <div className="form-actions">
        {unchanged && !submitting && <span className="form-actions-note">No changes to save</span>}
        <button type="submit" className="btn btn-primary" disabled={submitting || unchanged}>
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
