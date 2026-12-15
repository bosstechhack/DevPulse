import mongoose from 'mongoose';
import Issue, { ISSUE_PRIORITIES, ISSUE_STATUSES } from '../../models/Issue.js';
import Project from '../../models/Project.js';

const RECENT_ISSUE_LIMIT = 5;

// { OPEN: 0, IN_PROGRESS: 0, ... } filled in from [{ _id: 'OPEN', count: 3 }, ...].
function countsFor(keys, groups) {
  const counts = Object.fromEntries(keys.map((key) => [key, 0]));
  for (const { _id, count } of groups) counts[_id] = count;
  return counts;
}

// Two queries: the user's projects (membership read from the database), then one aggregation
// over issues in exactly those projects.
export async function getDashboard(req, res) {
  const userId = new mongoose.Types.ObjectId(req.userId);
  const projects = await Project.find({ members: userId }).select('name').lean();
  const projectNames = new Map(projects.map((p) => [p._id.toString(), p.name]));

  let stats = { byStatus: [], byPriority: [], recent: [] };
  if (projects.length > 0) {
    [stats] = await Issue.aggregate([
      { $match: { project: { $in: projects.map((p) => p._id) } } },
      {
        $facet: {
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
          recent: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $limit: RECENT_ISSUE_LIMIT },
            { $project: { title: 1, status: 1, priority: 1, type: 1, project: 1, createdAt: 1 } },
          ],
        },
      },
    ]);
  }

  const issuesByStatus = countsFor(ISSUE_STATUSES, stats.byStatus);

  res.status(200).json({
    success: true,
    message: 'Dashboard retrieved.',
    data: {
      totalProjects: projects.length,
      totalIssues: Object.values(issuesByStatus).reduce((sum, n) => sum + n, 0),
      issuesByStatus,
      issuesByPriority: countsFor(ISSUE_PRIORITIES, stats.byPriority),
      recentIssues: stats.recent.map((issue) => ({
        id: issue._id.toString(),
        title: issue.title,
        status: issue.status,
        priority: issue.priority,
        type: issue.type,
        project: { id: issue.project.toString(), name: projectNames.get(issue.project.toString()) },
        createdAt: issue.createdAt,
      })),
    },
  });
}
