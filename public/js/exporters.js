import { escapeHtml, formatDateTime, formatMs, formatNumber, hostOf, severityLabel } from './ui.js';

export function csvEscape(value) {
  let text = String(value ?? '');
  // Neutralise spreadsheet formula injection (crawled titles/URLs are untrusted input).
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildIssuesCsv(report) {
  const rows = [['Severity', 'Category', 'Check', 'Issue', 'Affected URL', 'Details', 'Evidence', 'How to fix']];
  for (const issue of report.issues) {
    rows.push([
      severityLabel(issue.severity),
      issue.categoryLabel,
      issue.title,
      issue.message,
      issue.url,
      issue.detail,
      issue.evidence,
      issue.fix,
    ]);
  }
  return `\uFEFF${rows.map((row) => row.map(csvEscape).join(',')).join('\r\n')}\r\n`;
}

function printSeverityClass(severity) {
  return ['critical', 'high', 'medium', 'low', 'info'].includes(severity) ? severity : 'info';
}

/**
 * Builds a self-contained, print-optimized audit report. If report.agencyName is set,
 * CrawlHalo branding is removed so Agency customers can deliver it under their own name.
 */
export function buildPrintReportHtml(report) {
  const s = report.summary;
  const generated = formatDateTime(report.generatedAt);
  const whiteLabel = Boolean(report.agencyName);
  const brand = whiteLabel ? escapeHtml(report.agencyName) : 'CrawlHalo';
  const site = hostOf(report.startUrl);
  const preparedFor = report.clientName ? `Prepared for ${escapeHtml(report.clientName)}` : '';
  const severity = s.issuesBySeverity || {};
  const catCounts = s.categoryCounts || {};

  const groupsHtml = report.issueGroups.length
    ? report.issueGroups
        .map((group) => {
          const shown = group.affected.slice(0, 40);
          const rows = shown
            .map(
              (item) => `<tr>
                <td class="url">${escapeHtml(item.url)}</td>
                <td>${escapeHtml(item.message)}${item.detail ? `<div class="detail">${escapeHtml(item.detail)}</div>` : ''}</td>
              </tr>`,
            )
            .join('');
          const more = group.affected.length > shown.length ? `<p class="more">+ ${group.affected.length - shown.length} more affected items — see the CSV export for the complete list.</p>` : '';
          return `<section class="group">
            <div class="group-head">
              <span class="pill ${printSeverityClass(group.severity)}">${escapeHtml(severityLabel(group.severity))}</span>
              <h3>${escapeHtml(group.title)}</h3>
              <span class="count">${formatNumber(group.count)} affected</span>
            </div>
            <p class="fix"><strong>How to fix:</strong> ${escapeHtml(group.fix)}</p>
            <table class="items"><thead><tr><th style="width:38%">Affected URL</th><th>Finding</th></tr></thead><tbody>${rows}</tbody></table>
            ${more}
          </section>`;
        })
        .join('')
    : '<p class="empty">No issues were found in this crawl. Nice work.</p>';

  const pagesSorted = [...report.pages].sort((a, b) => b.issueCount - a.issueCount || String(a.requestedUrl).localeCompare(String(b.requestedUrl)));
  const pagesShown = pagesSorted.slice(0, 100);
  const pagesRows = pagesShown
    .map((page) => {
      const status = page.status || 'ERR';
      const statusClass = status >= 200 && status < 300 ? 'ok' : status === 0 || status >= 400 ? 'bad' : 'warn';
      return `<tr>
        <td class="url">${escapeHtml(page.finalUrl || page.requestedUrl)}</td>
        <td><span class="status ${statusClass}">${escapeHtml(status)}</span></td>
        <td>${escapeHtml(page.issueCount || 0)}</td>
        <td>${escapeHtml(page.score ?? '—')}</td>
        <td>${escapeHtml(page.isHtml ? formatNumber(page.wordCount || 0) : '—')}</td>
        <td>${escapeHtml(page.isHtml ? formatMs(page.responseTimeMs) : '—')}</td>
        <td class="title">${escapeHtml(page.title || (page.error ? page.error : '—'))}</td>
      </tr>`;
    })
    .join('');
  const pagesMore = pagesSorted.length > pagesShown.length ? `<p class="more">Showing the top ${pagesShown.length} of ${formatNumber(pagesSorted.length)} pages, sorted by issue count. The JSON export contains every page.</p>` : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Technical SEO Audit — ${site}</title>
<style>
  @page { size: A4; margin: 14mm 13mm; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #f3f4f6; color: #111827; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 1.5; }
  .toolbar { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 24px; background: #0b111a; color: #f5f2e9; }
  .toolbar span { opacity: .75; font-size: 12px; }
  .toolbar button { border: 0; border-radius: 999px; padding: 9px 18px; background: #c8f560; color: #0b1007; font: inherit; font-weight: 800; cursor: pointer; }
  .page { max-width: 900px; margin: 24px auto 60px; padding: 38px 40px 44px; background: #fff; box-shadow: 0 10px 40px rgba(0,0,0,.08); }
  .brandbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding-bottom: 18px; border-bottom: 2px solid #111827; margin-bottom: 24px; }
  .brand { font-family: Georgia, "Times New Roman", serif; font-size: 28px; line-height: 1; }
  .brand em { color: #4d7c0f; }
  .brand-sub { margin-top: 5px; color: #6b7280; font-size: 10px; letter-spacing: .12em; text-transform: uppercase; }
  .report-kind { text-align: right; color: #374151; font-size: 11px; line-height: 1.6; }
  .report-kind strong { display: block; color: #111827; font-size: 13px; }
  h1 { margin: 0 0 6px; font-family: Georgia, "Times New Roman", serif; font-size: 36px; font-weight: 400; line-height: 1.05; }
  .lede { margin: 0 0 22px; color: #4b5563; font-size: 13px; }
  .summary { display: grid; grid-template-columns: 150px 1fr; gap: 16px; margin-bottom: 18px; }
  .score-box { display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid #d1d5db; border-radius: 12px; padding: 18px 10px; background: #f9fafb; }
  .score { font-family: Georgia, "Times New Roman", serif; font-size: 58px; line-height: .9; }
  .grade { margin-top: 5px; color: #4d7c0f; font-weight: 800; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
  .score-box small { margin-top: 5px; color: #6b7280; font-size: 10px; }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .stat { border: 1px solid #e5e7eb; border-radius: 10px; padding: 11px 13px; }
  .stat span { display: block; color: #6b7280; font-size: 9.5px; letter-spacing: .08em; text-transform: uppercase; }
  .stat b { display: block; margin-top: 3px; font-size: 20px; line-height: 1.2; }
  .stat small { color: #6b7280; font-size: 10px; font-weight: 500; }
  .sevbar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 26px; }
  .sevbar span { padding: 5px 10px; border: 1px solid #e5e7eb; border-radius: 999px; font-size: 10.5px; font-weight: 700; }
  .pill { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 9px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; white-space: nowrap; }
  .pill.critical { background: #fee2e2; color: #991b1b; }
  .pill.high { background: #ffedd5; color: #9a3412; }
  .pill.medium { background: #fef3c7; color: #854d0e; }
  .pill.low { background: #dbeafe; color: #1e40af; }
  .pill.info { background: #e5e7eb; color: #374151; }
  h2 { margin: 30px 0 12px; padding-bottom: 6px; border-bottom: 1px solid #e5e7eb; font-family: Georgia, "Times New Roman", serif; font-size: 24px; font-weight: 400; }
  h3 { margin: 0; font-size: 13px; flex: 1; }
  .group { margin: 0 0 16px; padding: 13px 14px; border: 1px solid #e5e7eb; border-radius: 10px; break-inside: avoid; }
  .group-head { display: flex; align-items: center; gap: 9px; margin-bottom: 6px; }
  .count { color: #6b7280; font-size: 10px; white-space: nowrap; }
  .fix { margin: 0 0 10px; color: #374151; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; }
  .items th, .pages th { padding: 6px 7px; border-bottom: 1px solid #d1d5db; color: #6b7280; font-size: 9px; letter-spacing: .07em; text-align: left; text-transform: uppercase; }
  .items td, .pages td { padding: 6px 7px; border-bottom: 1px solid #f0f1f3; vertical-align: top; }
  .items tr:last-child td, .pages tr:last-child td { border-bottom: 0; }
  .url { color: #1d4ed8; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 9.5px; line-height: 1.45; word-break: break-all; }
  .detail { margin-top: 2px; color: #6b7280; font-size: 10px; word-break: break-word; }
  .more { margin: 7px 0 0; color: #6b7280; font-size: 10px; }
  .empty { padding: 20px; border: 1px dashed #d1d5db; border-radius: 10px; color: #4b5563; text-align: center; }
  .pages { font-size: 10.5px; }
  .pages .title { color: #4b5563; }
  .status { display: inline-block; min-width: 30px; padding: 1px 5px; border-radius: 4px; background: #e5e7eb; font-family: ui-monospace, Consolas, monospace; font-size: 9.5px; font-weight: 700; text-align: center; }
  .status.ok { background: #dcfce7; color: #166534; }
  .status.bad { background: #fee2e2; color: #991b1b; }
  .status.warn { background: #fef3c7; color: #854d0e; }
  .method { margin-top: 26px; padding-top: 14px; border-top: 1px solid #e5e7eb; color: #6b7280; font-size: 10px; line-height: 1.6; }
  .method strong { color: #374151; }
  .footer { display: flex; justify-content: space-between; gap: 16px; margin-top: 18px; color: #9ca3af; font-size: 9.5px; }
  @media print {
    body { background: #fff; }
    .toolbar { display: none !important; }
    .page { max-width: none; margin: 0; padding: 0; box-shadow: none; }
    a { color: inherit; text-decoration: none; }
  }
</style>
</head>
<body>
<div class="toolbar">
  <span>Your browser's print dialog is open. Choose “Save as PDF” to keep a copy.</span>
  <button type="button" onclick="window.print()">Print / Save as PDF</button>
</div>
<div class="page">
  <div class="brandbar">
    <div>
      <div class="brand">${whiteLabel ? brand : 'Crawl<em>Halo</em>'}</div>
      <div class="brand-sub">${whiteLabel ? 'Technical SEO Audit' : 'Technical SEO audit report'}</div>
    </div>
    <div class="report-kind">
      <strong>${escapeHtml(site)}</strong>
      ${preparedFor ? `${preparedFor}<br>` : ''}
      ${escapeHtml(generated)}<br>
      ${s.checksRun} checks · ${formatNumber(s.pagesCrawled)} pages crawled
    </div>
  </div>

  <h1>Technical SEO Audit</h1>
  <p class="lede">A prioritized review of crawlability, on-page content, links, performance, security headers, structured data, and social tags for <strong>${escapeHtml(report.startUrl)}</strong>.</p>

  <div class="summary">
    <div class="score-box">
      <div class="score">${s.score}</div>
      <div class="grade">Grade ${escapeHtml(s.grade)} · ${escapeHtml(s.gradeLabel)}</div>
      <small>Health score / 100</small>
    </div>
    <div class="stats">
      <div class="stat"><span>Pages crawled</span><b>${formatNumber(s.pagesCrawled)}</b><small>${formatNumber(s.pagesFailed)} errors</small></div>
      <div class="stat"><span>Issues found</span><b>${formatNumber(s.totalIssues)}</b><small>${formatNumber(s.pagesWithIssues)} pages affected</small></div>
      <div class="stat"><span>Critical / high</span><b>${formatNumber(severity.critical || 0)} / ${formatNumber(severity.high || 0)}</b><small>fix these first</small></div>
      <div class="stat"><span>Broken internal links</span><b>${formatNumber(s.brokenLinks || 0)}</b><small>on crawled pages</small></div>
      <div class="stat"><span>Avg. response time</span><b>${escapeHtml(formatMs(s.avgResponseMs))}</b><small>HTML responses</small></div>
      <div class="stat"><span>Total words crawled</span><b>${formatNumber(s.totalWords)}</b><small>approx. body text</small></div>
    </div>
  </div>

  <div class="sevbar">
    <span>Critical: ${formatNumber(severity.critical || 0)}</span>
    <span>High: ${formatNumber(severity.high || 0)}</span>
    <span>Medium: ${formatNumber(severity.medium || 0)}</span>
    <span>Low: ${formatNumber(severity.low || 0)}</span>
    <span>Crawlability: ${formatNumber(catCounts.crawlability || 0)}</span>
    <span>On-page: ${formatNumber(catCounts.onpage || 0)}</span>
    <span>Performance: ${formatNumber(catCounts.performance || 0)}</span>
    <span>Structured data: ${formatNumber(catCounts.structured || 0)}</span>
  </div>

  <h2>Priority issues</h2>
  ${groupsHtml}

  <h2>Pages</h2>
  <table class="pages">
    <thead><tr><th style="width:38%">Page</th><th>Status</th><th>Issues</th><th>Score</th><th>Words</th><th>Response</th><th>Title / error</th></tr></thead>
    <tbody>${pagesRows}</tbody>
  </table>
  ${pagesMore}

  <div class="method">
    <strong>Methodology.</strong> The crawler fetched ${formatNumber(s.pagesCrawled)} URLs and ran ${s.checksRun} technical checks on server-rendered HTML. Each page starts at 100; critical findings subtract 20, high 10, medium 5, and low 2. The site score is the average page score minus site-level issues, clamped to 0–100. JavaScript-rendered content and external links are out of scope. Scores are directional and best used to track progress between audits.
    ${whiteLabel ? '' : '<br>Generated with CrawlHalo — pay-once technical SEO audits.'}
  </div>
  <div class="footer">
    <span>${whiteLabel ? `Prepared by ${brand}` : 'CrawlHalo'}</span>
    <span>${preparedFor ? preparedFor + ' · ' : ''}Confidential</span>
  </div>
</div>
</body>
</html>`;
}
