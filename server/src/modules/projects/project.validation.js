import { z } from 'zod';
import {
  PROJECT_DESCRIPTION_MAX,
  PROJECT_NAME_MAX,
  PROJECT_NAME_MIN,
} from '../../models/Project.js';

const name = z
  .string()
  .trim()
  .min(PROJECT_NAME_MIN, `Project name must be at least ${PROJECT_NAME_MIN} characters`)
  .max(PROJECT_NAME_MAX, `Project name must be at most ${PROJECT_NAME_MAX} characters`);

const description = z
  .string()
  .trim()
  .max(PROJECT_DESCRIPTION_MAX, `Description must be at most ${PROJECT_DESCRIPTION_MAX} characters`);

// Unknown fields such as `owner` and `members` are stripped: the server sets them, never the client.
export const createProjectSchema = z.object({
  name,
  description: description.optional(),
});

export const updateProjectSchema = z
  .object({
    name: name.optional(),
    description: description.optional(),
  })
  .refine((data) => data.name !== undefined || data.description !== undefined, {
    message: 'Provide a name or description to update',
  });

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Email must be a valid email address')),
});
