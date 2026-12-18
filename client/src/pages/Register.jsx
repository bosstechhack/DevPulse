import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import FormField from '../components/ui/FormField.jsx';
import Alert from '../components/ui/Alert.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { PASSWORD_MAX, PASSWORD_MIN, compactErrors, validateEmail } from '../utils/validation.js';

function validate({ name, email, password, confirmPassword }) {
  let passwordError = '';
  if (!password) passwordError = 'Password is required';
  else if (password.length < PASSWORD_MIN)
    passwordError = `Password must be at least ${PASSWORD_MIN} characters`;
  else if (password.length > PASSWORD_MAX)
    passwordError = `Password must be at most ${PASSWORD_MAX} characters`;

  return compactErrors({
    name: name.trim() ? (name.trim().length > 100 ? 'Name must be at most 100 characters' : '') : 'Name is required',
    email: validateEmail(email),
    password: passwordError,
    // Checked only here: the API never receives the confirmation.
    confirmPassword:
      confirmPassword === password ? '' : confirmPassword ? 'Passwords do not match' : 'Confirm your password',
  });
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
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
    const found = validate(form);
    setErrors(found);
    setApiError('');
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate('/', { replace: true });
    } catch (error) {
      setApiError(error.message);
      setErrors(error.fieldErrors ?? {});
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start tracking issues in a few seconds."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <Alert>{apiError}</Alert>
        <FormField
          label="Name"
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={update}
          error={errors.name}
          autoFocus
        />
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update}
          error={errors.email}
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={update}
          error={errors.password}
          hint={`At least ${PASSWORD_MIN} characters.`}
        />
        <FormField
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={update}
          error={errors.confirmPassword}
        />
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? (
            <>
              <Spinner label="Creating account" /> Creating account…
            </>
          ) : (
            'Create account'
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
