import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

const dir = config.storage.reportsDir;

async function ensureDir() {
  await fs.mkdir(dir, { recursive: true });
}

/** Persist a report and return its id. */
export async function saveReport(report) {
  await ensureDir();
  const file = path.join(dir, `${report.id}.json`);
  await fs.writeFile(file, JSON.stringify(report, null, 2), 'utf8');
  return report.id;
}

export async function getReport(id) {
  if (!/^[\w-]+$/.test(id)) return null; // guard against path traversal
  try {
    const raw = await fs.readFile(path.join(dir, `${id}.json`), 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** List report summaries (newest first). */
export async function listReports(limit = 50) {
  await ensureDir();
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json'));
  const reports = [];
  for (const f of files) {
    try {
      const r = JSON.parse(await fs.readFile(path.join(dir, f), 'utf8'));
      reports.push({
        id: r.id,
        url: r.url,
        finalUrl: r.page?.url,
        title: r.page?.title || '',
        overall: r.scores?.overall ?? 0,
        createdAt: r.createdAt,
      });
    } catch {
      /* skip corrupt file */
    }
  }
  return reports.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, limit);
}

export async function deleteReport(id) {
  if (!/^[\w-]+$/.test(id)) return false;
  try {
    await fs.unlink(path.join(dir, `${id}.json`));
    return true;
  } catch {
    return false;
  }
}
