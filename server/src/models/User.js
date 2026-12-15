import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const USER_ROLES = Object.freeze(['USER', 'ADMIN']);
export const BCRYPT_COST = 12;
export const PASSWORD_MIN_LENGTH = 8;

// Deliberately simple: one "@", no whitespace, and a dot in the domain part.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      unique: true,
      match: [EMAIL_PATTERN, 'Email must be a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      // Checked on the plaintext before the save hook hashes it (validation runs first).
      minlength: [PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`],
      // Never returned by queries unless explicitly requested with .select('+password').
      select: false,
    },
    // Kept for compatibility; the MVP has no admin features and registration always creates USER.
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Role must be one of: USER, ADMIN',
      },
      default: 'USER',
    },
  },
  { timestamps: true },
);

// Hash only when the password was set or changed. Saving a document after editing another
// field leaves the stored hash untouched, so an existing hash is never hashed a second time.
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, BCRYPT_COST);
});

// Requires the document to have been loaded with .select('+password').
userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
