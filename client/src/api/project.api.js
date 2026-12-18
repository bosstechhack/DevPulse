import api from './axios.js';

// Each call resolves to the `data` part of the API's { success, message, data } response.
export const projectApi = {
  getProjects: ({ signal } = {}) => api.get('/projects', { signal }).then((res) => res.data.data.projects),
  getProject: (projectId, { signal } = {}) =>
    api.get(`/projects/${projectId}`, { signal }).then((res) => res.data.data.project),
  createProject: (payload) => api.post('/projects', payload).then((res) => res.data.data.project),
  updateProject: (projectId, payload) =>
    api.patch(`/projects/${projectId}`, payload).then((res) => res.data.data.project),
  addProjectMember: (projectId, email) =>
    api.post(`/projects/${projectId}/members`, { email }).then((res) => res.data.data.project),
};

export const { getProjects, getProject, createProject, updateProject, addProjectMember } = projectApi;
