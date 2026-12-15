import { z } from 'zod';
import { PASSWORD_MIN_LENGTH } from '../../models/User.js';

const email = z.string().trim().toLowerCase().pipe(z.email('Email must be a valid email address'));

// Unknown fields such as `role` are stripped, so clients can never choose their own role.
export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be at most 100 characters'),
  email,
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
    // bcrypt only uses the first 72 bytes of a password.
    .max(72, 'Password must be at most 72 characters'),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});
