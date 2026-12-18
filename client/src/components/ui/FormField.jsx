import { useId } from 'react';

// Label, input (textarea with multiline, select with options) and inline error, wired up for
// screen readers. options: [{ value, label }].
export default function FormField({ label, error, hint, multiline = false, options, ...inputProps }) {
  const Control = options ? 'select' : multiline ? 'textarea' : 'input';
  const id = useId();
  const messageId = `${id}-message`;
  const message = error || hint;

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Control
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={message ? messageId : undefined}
        className={error ? 'input input-error' : 'input'}
        {...inputProps}
      >
        {options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Control>
      {message && (
        <p id={messageId} className={error ? 'field-error' : 'field-hint'}>
          {message}
        </p>
      )}
    </div>
  );
}
