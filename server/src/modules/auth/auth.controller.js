import User from '../../models/User.js';
import { signToken } from '../../utils/jwt.js';
import { httpError } from '../../utils/httpError.js';
import { loginSchema, registerSchema } from './auth.validation.js';

const DUPLICATE_KEY = 11000;

// The only user fields ever sent to clients; the password hash is never included.
function toProfile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function register(req, res) {
  const { name, email, password } = registerSchema.parse(req.body);

  if (await User.exists({ email })) {
    throw httpError(409, 'Email is already registered.');
  }

  let user;
  try {
    // role is never taken from the request; the model default makes every new account USER.
    user = await User.create({ name, email, password });
  } catch (error) {
    // Two simultaneous sign-ups with the same email: the unique index rejects the second.
    if (error.code === DUPLICATE_KEY) throw httpError(409, 'Email is already registered.');
    throw error;
  }

  res.status(201).json({
    success: true,
    message: 'Registration successful.',
    data: { token: signToken(user.id), user: toProfile(user) },
  });
}

export async function login(req, res) {
  const { email, password } = loginSchema.parse(req.body);

  const user = await User.findOne({ email }).select('+password');
  // Same response for an unknown email and a wrong password.
  if (!user || !(await user.comparePassword(password))) {
    throw httpError(401, 'Invalid email or password.');
  }

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: { token: signToken(user.id), user: toProfile(user) },
  });
}

export async function me(req, res) {
  const user = await User.findById(req.userId);
  if (!user) {
    throw httpError(401, 'Invalid or expired token.');
  }

  res.status(200).json({
    success: true,
    message: 'Current user.',
    data: { user: toProfile(user) },
  });
}
