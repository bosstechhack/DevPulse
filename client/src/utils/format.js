const dateFormatter = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

// One date style across the app, e.g. "15 Dec 2026" (order follows the browser's locale).
export function formatDate(value) {
  return dateFormatter.format(new Date(value));
}

// Display labels for the API's enum values.
export const STATUS_LABELS = { OPEN: 'Open', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved' };
export const PRIORITY_LABELS = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', CRITICAL: 'Critical' };
export const TYPE_LABELS = { BUG: 'Bug', FEATURE: 'Feature', TASK: 'Task' };

export const STATUSES = Object.keys(STATUS_LABELS);
export const PRIORITIES = Object.keys(PRIORITY_LABELS);
export const TYPES = Object.keys(TYPE_LABELS);

// { value, label } pairs for <select> options.
export const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));
