import axios from 'axios';

// Generous timeout: the crawl/analysis is async (we poll a job), but a single
// poll can briefly wait while the server does heavy multi-page work.
const api = axios.create({ baseURL: '/api', timeout: 90000 });

const TOKEN_KEY = 'aeo_token';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

// Attach the auth token to every request.
api.interceptors.request.use((cfg) => {
  const t = getToken();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

// On 401, clear the token and notify the app to show the login screen.
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      setToken(null);
      window.dispatchEvent(new Event('aeo-unauthorized'));
    }
    return Promise.reject(err);
  }
);

/** Log in with the shared password. Returns true on success. */
export async function login(password) {
  const { data } = await api.post('/login', { password });
  if (data.token) setToken(data.token);
  return data;
}

export function logout() {
  setToken(null);
}

/** Start a crawl+analysis job. Returns the initial job view ({ id, status, ... }). */
export async function startAnalysis({ url, scope = 'exact', settings = {}, withAI = true }) {
  const { data } = await api.post('/analyze', { url, scope, settings, withAI });
  return data;
}

export async function getJob(id) {
  const { data } = await api.get(`/jobs/${id}`);
  return data;
}

export async function cancelJob(id) {
  const { data } = await api.post(`/jobs/${id}/cancel`);
  return data;
}

/**
 * Poll a job until it finishes. Calls onProgress(jobView) each tick.
 * Resolves with the final report (or rejects on error/cancel).
 */
export async function pollJob(id, onProgress, { intervalMs = 1200, signal } = {}) {
  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (signal?.aborted) throw new Error('cancelled');
    const job = await getJob(id);
    onProgress?.(job);
    if (job.status === 'done') return job.report;
    if (job.status === 'error') throw new Error(job.error || 'Analysis failed.');
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

export async function optimizePage(url, withAI = true) {
  const { data } = await api.post('/optimize-page', { url, withAI });
  return data;
}

export async function compare(urls) {
  const { data } = await api.post('/compare', { urls });
  return data.comparison;
}

export async function getHistory() {
  const { data } = await api.get('/reports');
  return data.reports;
}

export async function getReport(id) {
  const { data } = await api.get(`/reports/${id}`);
  return data;
}

export async function deleteReport(id) {
  const { data } = await api.delete(`/reports/${id}`);
  return data;
}

export async function getHealth() {
  const { data } = await api.get('/health');
  return data;
}
