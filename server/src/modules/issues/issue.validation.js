import mongoose from 'mongoose';
import { z } from 'zod';
import {
  ISSUE_DESCRIPTION_MAX,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  ISSUE_TITLE_MAX,
  ISSUE_TITLE_MIN,
  ISSUE_TYPES,
} from '../../models/Issue.js';

const title = z
  .string()
  .trim()
  .min(ISSUE_TITLE_MIN, `Title must be at least ${ISSUE_TITLE_MIN} characters`)
  .max(ISSUE_TITLE_MAX, `Title must be at most ${ISSUE_TITLE_MAX} characters`);
const description = z
  .string()
  .trim()
  .max(ISSUE_DESCRIPTION_MAX, `Description must be at most ${ISSUE_DESCRIPTION_MAX} characters`);
const type = z.enum(ISSUE_TYPES);
const priority = z.enum(ISSUE_PRIORITIES);
const status = z.enum(ISSUE_STATUSES);

// Unknown fields (project, reporter, status, assignee) are stripped: the server sets them.
export const createIssueSchema = z.object({
  title,
  description: description.optional(),
  type: type.optional(),
  priority: priority.optional(),
});

export const updateIssueSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    type: type.optional(),
    priority: priority.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Provide at least one of: title, description, type, priority',
  });

export const listIssuesQuerySchema = z.object({
  status: status.optional(),
  priority: priority.optional(),
});

// null unassigns the issue.
export const assignIssueSchema = z.object({
  assigneeId: z
    .string()
    .refine((id) => mongoose.isValidObjectId(id), 'assigneeId must be a valid user ID')
    .nullable(),
});

export const updateStatusSchema = z.object({ status });
