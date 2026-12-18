import api from './axios.js';

// Resolves to { totalProjects, totalIssues, issuesByStatus, issuesByPriority, recentIssues }.
export const dashboardApi = {
  get: ({ signal } = {}) => api.get('/dashboard', { signal }).then((res) => res.data.data),
};
