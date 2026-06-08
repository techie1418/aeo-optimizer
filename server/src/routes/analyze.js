import { Router } from 'express';
import { analyzeUrl, optimizePage } from '../pipeline.js';
import { createJob, getJob, jobView, cancelJob } from '../services/jobManager.js';
import { resolveSettings } from '../services/crawlQueue.js';
import { SCOPES } from '../crawler/scope.js';

export const analyzeRouter = Router();

/**
 * POST /api/analyze  { url, scope?, settings?, withAI? }
 * Starts a crawl+analysis job and returns its id. Poll GET /api/jobs/:id.
 */
analyzeRouter.post('/analyze', (req, res) => {
  const { url, scope = 'exact', settings = {}, withAI = true } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'A "url" string is required.' });
  }
  if (!SCOPES.includes(scope)) {
    return res.status(400).json({ error: `Invalid scope. Use one of: ${SCOPES.join(', ')}.` });
  }
  try {
    const resolved = resolveSettings(scope, settings);
    const job = createJob({ url, scope, settings: resolved, withAI });
    res.status(202).json(jobView(job));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/optimize-page  { url, withAI? }
 * On-demand content-optimization suggestions for a single page.
 */
analyzeRouter.post('/optimize-page', async (req, res) => {
  const { url, withAI = true } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'A "url" string is required.' });
  }
  try {
    const data = await optimizePage(url, { withAI });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: `Optimization failed: ${err.message}` });
  }
});

/** GET /api/jobs/:id  → live progress; includes the report once status==='done'. */
analyzeRouter.get('/jobs/:id', (req, res) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found or expired.' });
  res.json(jobView(job, { includeReport: true }));
});

/** POST /api/jobs/:id/cancel */
analyzeRouter.post('/jobs/:id/cancel', (req, res) => {
  const ok = cancelJob(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Job not found or already finished.' });
  res.json({ cancelled: true });
});

/**
 * POST /api/compare  { urls: [a, b] }
 * Competitor comparison — analyzes 2-4 URLs (single page each) side by side.
 */
analyzeRouter.post('/compare', async (req, res) => {
  const { urls } = req.body || {};
  if (!Array.isArray(urls) || urls.length < 2) {
    return res.status(400).json({ error: 'Provide an array of 2–4 "urls".' });
  }
  try {
    const reports = await Promise.all(
      urls.slice(0, 4).map((u) => analyzeUrl(u, { withAI: false }))
    );
    const comparison = reports.map((r) => ({
      id: r.id,
      url: r.url,
      title: r.page.title,
      overall: r.scores.overall,
      categories: r.scores.categories,
    }));
    res.json({ comparison });
  } catch (err) {
    res.status(502).json({ error: `Comparison failed: ${err.message}` });
  }
});
