import mongoose from 'mongoose';

export const ISSUE_TYPES = Object.freeze(['BUG', 'FEATURE', 'TASK']);
export const ISSUE_PRIORITIES = Object.freeze(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
export const ISSUE_STATUSES = Object.freeze(['OPEN', 'IN_PROGRESS', 'RESOLVED']);
export const ISSUE_TITLE_MIN = 3;
export const ISSUE_TITLE_MAX = 150;
export const ISSUE_DESCRIPTION_MAX = 5000;

const { ObjectId } = mongoose.Schema.Types;

const issueSchema = new mongoose.Schema(
  {
    project: { type: ObjectId, ref: 'Project', required: [true, 'Project is required'] },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [ISSUE_TITLE_MIN, `Title must be at least ${ISSUE_TITLE_MIN} characters`],
      maxlength: [ISSUE_TITLE_MAX, `Title must be at most ${ISSUE_TITLE_MAX} characters`],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [ISSUE_DESCRIPTION_MAX, `Description must be at most ${ISSUE_DESCRIPTION_MAX} characters`],
    },
    type: {
      type: String,
      enum: { values: ISSUE_TYPES, message: 'Type must be one of: BUG, FEATURE, TASK' },
      default: 'TASK',
    },
    priority: {
      type: String,
      enum: {
        values: ISSUE_PRIORITIES,
        message: 'Priority must be one of: LOW, MEDIUM, HIGH, CRITICAL',
      },
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: {
        values: ISSUE_STATUSES,
        message: 'Status must be one of: OPEN, IN_PROGRESS, RESOLVED',
      },
      default: 'OPEN',
    },
    reporter: { type: ObjectId, ref: 'User', required: [true, 'Reporter is required'] },
    assignee: { type: ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

// Project issue lists are filtered by status and shown newest first.
issueSchema.index({ project: 1, status: 1 });
issueSchema.index({ project: 1, createdAt: -1 });

const Issue = mongoose.models.Issue || mongoose.model('Issue', issueSchema);

export default Issue;
