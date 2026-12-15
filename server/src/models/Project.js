import mongoose from 'mongoose';

export const PROJECT_NAME_MIN = 3;
export const PROJECT_NAME_MAX = 100;
export const PROJECT_DESCRIPTION_MAX = 1000;

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [PROJECT_NAME_MIN, `Project name must be at least ${PROJECT_NAME_MIN} characters`],
      maxlength: [PROJECT_NAME_MAX, `Project name must be at most ${PROJECT_NAME_MAX} characters`],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [
        PROJECT_DESCRIPTION_MAX,
        `Description must be at most ${PROJECT_DESCRIPTION_MAX} characters`,
      ],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Project owner is required'],
    },
    // Everyone who can see the project, owner included. No per-project roles.
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true },
);

// Listing a user's projects queries by member.
projectSchema.index({ members: 1 });

// The owner is always a member, however the project is created.
projectSchema.pre('validate', function ensureOwnerIsMember() {
  if (this.owner && !this.members.some((id) => id.equals(this.owner))) {
    this.members.unshift(this.owner);
  }
});

const Project = mongoose.models.Project || mongoose.model('Project', projectSchema);

export default Project;
