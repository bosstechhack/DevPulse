import mongoose from 'mongoose';
import Issue from '../../models/Issue.js';
import { httpError } from '../../utils/httpError.js';
import { findProjectForMember } from '../projects/project.access.js';

// Loads an issue and its project, and checks from the database that the user is a member of
// that project. 400 for a malformed ID, 404 if the issue does not exist, 403 for non-members.
export async function findIssueForMember(issueId, userId) {
  if (!mongoose.isValidObjectId(issueId)) {
    throw httpError(400, 'Invalid issue ID.');
  }

  const issue = await Issue.findById(issueId);
  if (!issue) {
    throw httpError(404, 'Issue not found.');
  }

  const project = await findProjectForMember(issue.project, userId);
  return { issue, project };
}
