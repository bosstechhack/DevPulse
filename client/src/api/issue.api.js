import api from './axios.js';

// Each call resolves to the `data` part of the API's { success, message, data } response.
// The server sets project, reporter, initial status and assignee on create, so they are never sent.
export const issueApi = {
  // filters: { status, priority }; empty values are left out of the query string.
  getProjectIssues: (projectId, filters = {}, { signal } = {}) => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
    return api
      .get(`/projects/${projectId}/issues`, { params, signal })
      .then((res) => res.data.data.issues);
  },
  getIssue: (issueId, { signal } = {}) =>
    api.get(`/issues/${issueId}`, { signal }).then((res) => res.data.data.issue),
  createIssue: (projectId, payload) =>
    api.post(`/projects/${projectId}/issues`, payload).then((res) => res.data.data.issue),
  updateIssue: (issueId, payload) =>
    api.patch(`/issues/${issueId}`, payload).then((res) => res.data.data.issue),
  // null unassigns the issue.
  updateIssueAssignee: (issueId, assigneeId) =>
    api.patch(`/issues/${issueId}/assignee`, { assigneeId }).then((res) => res.data.data.issue),
  updateIssueStatus: (issueId, status) =>
    api.patch(`/issues/${issueId}/status`, { status }).then((res) => res.data.data.issue),
};

export const {
  getProjectIssues,
  getIssue,
  createIssue,
  updateIssue,
  updateIssueAssignee,
  updateIssueStatus,
} = issueApi;
