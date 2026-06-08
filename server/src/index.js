import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { config, authRequired } from './config.js';
import { aiStatus } from './ai/provider.js';
import { dataForSEOStatus } from './services/dataforseo.js';
import { loginHandler, requireAuth } from './auth.js';
import { analyzeRouter } from './routes/analyze.js';
import { reportsRouter } from './routes/reports.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');

// Safety net: never let a stray async error crash the whole server.
process.on('unhandledRejection', (reason) => console.error('[unhandledRejection]', reason));
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));

const app = express();
app.use(express.json({ limit: '4mb' }));
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || config.corsOrigin.includes(origin)) return cb(null, true);
      cb(null, false);
    },
  })
);

// --- Open endpoints (no auth) ---
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    authRequired: authRequired(),
    ai: aiStatus(),
    dataforseo: dataForSEOStatus(),
    crawler: { usePuppeteer: config.crawler.usePuppeteer },
  });
});
app.post('/api/login', loginHandler);

// --- Everything else under /api requires the password (when one is set) ---
app.use('/api', requireAuth);
app.use('/api', analyzeRouter);
app.use('/api', reportsRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// --- Serve the built React client (production single-service deploy) ---
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // SPA fallback: send index.html for any non-API GET route.
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(
    `\n  AEO Optimizer      →  http://localhost:${config.port}` +
      `\n  Auth               →  ${authRequired() ? 'password protected' : 'open (no APP_PASSWORD set)'}` +
      `\n  AI provider        →  ${aiStatus().provider} (${aiStatus().enabled ? aiStatus().model : 'no key — heuristic mode'})` +
      `\n  DataForSEO         →  ${dataForSEOStatus().enabled ? 'enabled' : 'disabled'}` +
      `\n  Client build       →  ${fs.existsSync(clientDist) ? 'served' : 'not built (dev mode)'}\n`
  );
});
