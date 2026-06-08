import crypto from 'node:crypto';
import { analyzeSite } from '../pipeline.js';

/**
 * In-memory crawl-job registry. Each job runs analyzeSite() asynchronously and
 * exposes live progress that the client polls via GET /api/jobs/:id.
 *
 * Jobs are kept for a short TTL after completion, then garbage-collected.
 */
const jobs = new Map();
const JOB_TTL_MS = 10 * 60 * 1000; // keep finished jobs for 10 minutes

export function createJob({ url, scope, settings, withAI }) {
  const id = crypto.randomUUID();
  const startedAt = Date.now();

  const job = {
    id,
    url,
    scope,
    settings,
    withAI,
    status: 'queued', // queued | crawling | analyzing | done | error
    progress: {
      crawled: 0,
      queued: 1,
      depthReached: 0,
      maxPages: settings?.maxPages ?? null,
      lastUrl: null,
      lastStatus: null,
      crawledUrls: [],
    },
    startedAt,
    finishedAt: null,
    reportId: null,
    report: null,
    error: null,
  };
  jobs.set(id, job);

  // Kick off asynchronously (do not await).
  run(job).catch((err) => {
    job.status = 'error';
    job.error = err.message;
    job.finishedAt = Date.now();
  });

  scheduleGc();
  return job;
}

async function run(job) {
  job.status = 'crawling';
  const signal = { aborted: false };
  job.signal = signal;

  const onProgress = (p) => {
    if (p.phase === 'analyzing') {
      job.status = 'analyzing';
      job.progress.analyzed = p.analyzed;
    }
    job.progress.crawled = p.crawled;
    job.progress.queued = p.queued;
    job.progress.depthReached = p.depthReached;
    job.progress.maxPages = p.maxPages ?? job.progress.maxPages;
    job.progress.lastUrl = p.lastUrl ?? job.progress.lastUrl;
    job.progress.lastStatus = p.lastStatus ?? job.progress.lastStatus;
    if (p.lastUrl) {
      job.progress.crawledUrls.push({ url: p.lastUrl, status: p.lastStatus });
      if (job.progress.crawledUrls.length > 200) job.progress.crawledUrls.shift();
    }
    // crude ETA: elapsed-per-page * remaining
    const elapsed = Date.now() - job.startedAt;
    const per = p.crawled ? elapsed / p.crawled : elapsed;
    const remaining = Math.max(0, Math.min(p.maxPages || 0, p.crawled + p.queued) - p.crawled);
    job.progress.etaMs = Math.round(per * remaining);
  };

  const report = await analyzeSite({
    url: job.url,
    scope: job.scope,
    settings: job.settings,
    withAI: job.withAI,
    onProgress,
    signal,
  });

  job.status = 'done';
  job.report = report;
  job.reportId = report.id;
  job.finishedAt = Date.now();
}

export function getJob(id) {
  return jobs.get(id) || null;
}

export function cancelJob(id) {
  const job = jobs.get(id);
  if (job && job.signal) {
    job.signal.aborted = true;
    job.status = 'error';
    job.error = 'Cancelled by user.';
    job.finishedAt = Date.now();
    return true;
  }
  return false;
}

/** Public view (omit internal signal + heavy report unless done). */
export function jobView(job, { includeReport = false } = {}) {
  if (!job) return null;
  return {
    id: job.id,
    url: job.url,
    scope: job.scope,
    status: job.status,
    progress: job.progress,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    reportId: job.reportId,
    error: job.error,
    report: includeReport && job.status === 'done' ? job.report : undefined,
  };
}

let gcTimer = null;
function scheduleGc() {
  if (gcTimer) return;
  gcTimer = setInterval(() => {
    const now = Date.now();
    for (const [id, job] of jobs) {
      if (job.finishedAt && now - job.finishedAt > JOB_TTL_MS) jobs.delete(id);
    }
    if (jobs.size === 0) {
      clearInterval(gcTimer);
      gcTimer = null;
    }
  }, 60 * 1000);
  if (gcTimer.unref) gcTimer.unref();
}
