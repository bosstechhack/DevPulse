// Client-side checks mirror the API's rules so users see problems before submitting.
// The API still validates everything.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

export function validateEmail(email) {
  if (!email.trim()) return 'Email is required';
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email address';
  return '';
}

// Drops empty messages so `Object.keys(errors).length === 0` means "valid".
export function compactErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

// Project rules match the API: name 3–100 characters, description up to 1000.
export const PROJECT_NAME_MIN = 3;
export const PROJECT_NAME_MAX = 100;
export const PROJECT_DESCRIPTION_MAX = 1000;

export function validateProject({ name, description }) {
  const trimmedName = name.trim();
  let nameError = '';
  if (!trimmedName) nameError = 'Project name is required';
  else if (trimmedName.length < PROJECT_NAME_MIN)
    nameError = `Project name must be at least ${PROJECT_NAME_MIN} characters`;
  else if (trimmedName.length > PROJECT_NAME_MAX)
    nameError = `Project name must be at most ${PROJECT_NAME_MAX} characters`;

  return compactErrors({
    name: nameError,
    description:
      description.trim().length > PROJECT_DESCRIPTION_MAX
        ? `Description must be at most ${PROJECT_DESCRIPTION_MAX} characters`
        : '',
  });
}

// Issue rules match the API: title 3–150 characters, description up to 5000.
export const ISSUE_TITLE_MIN = 3;
export const ISSUE_TITLE_MAX = 150;
export const ISSUE_DESCRIPTION_MAX = 5000;

export function validateIssue({ title, description }) {
  const trimmedTitle = title.trim();
  let titleError = '';
  if (!trimmedTitle) titleError = 'Title is required';
  else if (trimmedTitle.length < ISSUE_TITLE_MIN)
    titleError = `Title must be at least ${ISSUE_TITLE_MIN} characters`;
  else if (trimmedTitle.length > ISSUE_TITLE_MAX)
    titleError = `Title must be at most ${ISSUE_TITLE_MAX} characters`;

  return compactErrors({
    title: titleError,
    description:
      description.trim().length > ISSUE_DESCRIPTION_MAX
        ? `Description must be at most ${ISSUE_DESCRIPTION_MAX} characters`
        : '',
  });
}
