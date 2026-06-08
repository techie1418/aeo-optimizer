import { Router } from 'express';
import { getReport, listReports, deleteReport } from '../storage/store.js';

export const reportsRouter = Router();

/** GET /api/reports — list saved report summaries (history). */
reportsRouter.get('/reports', async (_req, res) => {
  res.json({ reports: await listReports() });
});

/** GET /api/reports/:id — full saved report. */
reportsRouter.get('/reports/:id', async (req, res) => {
  const report = await getReport(req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found.' });
  res.json(report);
});

/** DELETE /api/reports/:id */
reportsRouter.delete('/reports/:id', async (req, res) => {
  const ok = await deleteReport(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Report not found.' });
  res.json({ deleted: true });
});
