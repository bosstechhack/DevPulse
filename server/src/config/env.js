import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const mongoUri = z
  .string()
  .trim()
  .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://');

// Fixed, non-secret signing key used only when NODE_ENV=test, so the test suite never
// needs (or reads) a real JWT_SECRET. It must never be used in any other environment.
export const TEST_JWT_SECRET = 'devpulse-test-only-jwt-secret-not-for-production-use';
const JWT_SECRET_MIN_LENGTH = 32;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: mongoUri.optional(),
    MONGODB_URI_TEST: mongoUri.optional(),
    CLIENT_URL: z.url().default('http://localhost:5173'),
    JWT_SECRET: z.string().trim().optional(),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('1d'),
  })
  .superRefine((values, ctx) => {
    // Tests use their own database; every other environment uses MONGODB_URI.
    const requiredKey = values.NODE_ENV === 'test' ? 'MONGODB_URI_TEST' : 'MONGODB_URI';
    if (!values[requiredKey]) {
      ctx.addIssue({
        code: 'custom',
        path: [requiredKey],
        message: `is required when NODE_ENV=${values.NODE_ENV}`,
      });
    }
    if (values.MONGODB_URI && values.MONGODB_URI === values.MONGODB_URI_TEST) {
      ctx.addIssue({
        code: 'custom',
        path: ['MONGODB_URI_TEST'],
        message: 'must point to a different database than MONGODB_URI',
      });
    }
    // Tests sign tokens with TEST_JWT_SECRET; every other environment needs a strong secret.
    if (values.NODE_ENV !== 'test') {
      if (!values.JWT_SECRET) {
        ctx.addIssue({
          code: 'custom',
          path: ['JWT_SECRET'],
          message: `is required when NODE_ENV=${values.NODE_ENV}`,
        });
      } else if (values.JWT_SECRET.length < JWT_SECRET_MIN_LENGTH) {
        ctx.addIssue({
          code: 'custom',
          path: ['JWT_SECRET'],
          message: `must be at least ${JWT_SECRET_MIN_LENGTH} characters`,
        });
      }
    }
  });

export function parseEnv(source) {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }

  const values = result.data;
  return {
    nodeEnv: values.NODE_ENV,
    isProduction: values.NODE_ENV === 'production',
    isTest: values.NODE_ENV === 'test',
    port: values.PORT,
    clientUrl: values.CLIENT_URL,
    mongoUri: values.NODE_ENV === 'test' ? values.MONGODB_URI_TEST : values.MONGODB_URI,
    jwtSecret: values.NODE_ENV === 'test' ? TEST_JWT_SECRET : values.JWT_SECRET,
    jwtExpiresIn: values.JWT_EXPIRES_IN,
  };
}

export const env = parseEnv(process.env);
