/** Export a DOM node to a multi-page PDF. Heavy deps are loaded on demand. */
export async function exportToPdf(node, filename = 'aeo-report.pdf') {
  if (!node) return;
  const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ]);
  const canvas = await html2canvas(node, {
    backgroundColor: '#0b1020',
    scale: 2,
    useCORS: true,
    logging: false,
  });
  const img = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgW = pageW;
  const imgH = (canvas.height * imgW) / canvas.width;

  let heightLeft = imgH;
  let position = 0;
  pdf.addImage(img, 'PNG', 0, position, imgW, imgH);
  heightLeft -= pageH;
  while (heightLeft > 0) {
    position -= pageH;
    pdf.addPage();
    pdf.addImage(img, 'PNG', 0, position, imgW, imgH);
    heightLeft -= pageH;
  }
  pdf.save(filename);
}

/** Flatten a report into rows and download as CSV. */
export function exportToCsv(report, filename = 'aeo-report.csv') {
  const rows = [['Category', 'Metric', 'Value']];
  rows.push(['Overall', 'AEO Score', report.scores.overall]);
  rows.push(['Overall', 'URL', report.url]);
  rows.push(['Overall', 'Scope', report.scope || 'exact']);
  rows.push(['Overall', 'Title', report.page.title]);

  // Site-wide crawl stats (multi-page reports)
  if (report.site) {
    const s = report.site;
    rows.push(['Site', 'Scope', s.scopeDescription]);
    rows.push(['Site', 'Pages crawled', s.pagesCrawled]);
    rows.push(['Site', 'Crawl depth reached', s.depthReached]);
    rows.push(['Site', 'Internal links discovered', s.internalLinksDiscovered]);
    rows.push(['Site', 'Broken links', s.brokenLinkCount]);
    rows.push(['Site', 'Crawlability score', s.crawlability.score]);
    (s.topPages || []).forEach((p) => rows.push(['Site', 'Top page', `${p.overall} — ${p.url}`]));
    (s.weakestPages || []).forEach((p) => rows.push(['Site', 'Weakest page', `${p.overall} — ${p.url}`]));
    (s.brokenLinks || []).forEach((b) => rows.push(['Site', 'Broken link', `${b.status} — ${b.url}`]));
    (s.crawledUrls || []).forEach((u) => rows.push(['Crawled URL', `score ${u.overall} (depth ${u.depth})`, u.url]));
  }

  for (const m of Object.values(report.modules)) {
    rows.push([m.label, 'Score', m.score]);
    rows.push([m.label, 'Status', m.status]);
    (m.issues || []).forEach((i) =>
      rows.push([m.label, `Issue (${i.priority})`, `${i.title} — ${i.detail}`])
    );
    (m.recommendations || []).forEach((r) => rows.push([m.label, 'Recommendation', r]));
  }

  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
