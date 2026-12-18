import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS } from '../../utils/format.js';

// Colour comes from CSS classes such as .badge-status-open, so every page shows the same badges.
function Badge({ kind, value, labels }) {
  return (
    <span className={`badge badge-${kind}-${value.toLowerCase().replace('_', '-')}`}>
      {labels[value] ?? value}
    </span>
  );
}

export const StatusBadge = ({ status }) => <Badge kind="status" value={status} labels={STATUS_LABELS} />;
export const PriorityBadge = ({ priority }) => (
  <Badge kind="priority" value={priority} labels={PRIORITY_LABELS} />
);
export const TypeBadge = ({ type }) => <Badge kind="type" value={type} labels={TYPE_LABELS} />;
