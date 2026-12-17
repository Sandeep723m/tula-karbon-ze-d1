import { useMemo, useState } from 'react';
import { Download, Eye, FileText } from 'lucide-react';
import { ledgerNumber, scopeName, siteFor, sourceFor, sumTonnes, tonnesFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import type { DemoCalculationRun } from '../../data/demoBackend';
import { Button, Status } from './Controls';
import type { OrganisationSetupState } from './SetupPages';

type ReportKind = 'ghg' | 'ccts';
const reportSections = [
  'Executive summary and background',
  'Reporting boundaries and methodology',
  'Emissions inventory and analytics',
  'Mitigation measures and roadmap',
  'Evidence, references and annexes',
  'Verification and sign-off details',
] as const;

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char));

function reportHtml({ kind, sections, organisation, rows, filters, setup, run, version, conclusion }: {
  kind: ReportKind; sections: string[]; organisation: string; rows: DemoRecord[]; filters: LedgerFilters;
  setup: OrganisationSetupState; run?: DemoCalculationRun; version: number; conclusion: string;
}) {
  const approved = rows.filter(row => row.status === 'Approved');
  const total = sumTonnes(approved, filters.basis);
  const sites = [...new Set(approved.map(row => siteFor(row).name))];
  const scopeTotals = (['scope1', 'scope2', 'scope3'] as const).map(scope => ({ scope, value: sumTonnes(approved.filter(row => sourceFor(row).scope === scope), filters.basis) }));
  const monthly = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(filters.year, index + 3, 1));
    const key = date.toISOString().slice(0, 7);
    return { name: date.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), value: sumTonnes(approved.filter(row => row.date.slice(0, 7) === key), filters.basis) };
  });
  const max = Math.max(1, ...monthly.map(month => month.value));
  const chart = `<svg viewBox="0 0 720 220" role="img" aria-label="Monthly approved emissions in tonnes of carbon dioxide equivalent"><line x1="38" y1="184" x2="710" y2="184" stroke="#b8adbf"/>${monthly.map((month, index) => { const height = 145 * month.value / max; const x = 48 + index * 55; return `<rect x="${x}" y="${184 - height}" width="32" height="${height}" rx="3" fill="#6A00FF"/><text x="${x + 16}" y="205" text-anchor="middle">${month.name}</text>`; }).join('')}</svg>`;
  const rowsTable = approved.map(row => `<tr><td>${escapeHtml(row.id)}</td><td>${escapeHtml(siteFor(row).name)}</td><td>${escapeHtml(row.sourceLabel ?? sourceFor(row).name)}</td><td>${escapeHtml(scopeName(sourceFor(row).scope))}</td><td>${escapeHtml(row.periodStart ?? row.date)}${row.periodEnd ? ` – ${escapeHtml(row.periodEnd)}` : ''}</td><td class="num">${tonnesFor(row, filters.basis) === undefined ? 'Unavailable' : ledgerNumber(tonnesFor(row, filters.basis) ?? 0)}</td></tr>`).join('');
  const sectionBody: Record<string, string> = {
    'Executive summary and background': `<p>This report summarises the ${kind === 'ghg' ? 'organisation greenhouse gas inventory and reduction roadmap' : 'plant-level CCTS annual emissions and compliance information'} for FY ${filters.year}. Values are sourced from the approved records in the submitted inventory package.</p><div class="metrics"><div>Approved emissions<strong>${ledgerNumber(total)} tCO₂e</strong></div><div>Approved records<strong>${approved.length}</strong></div><div>Facilities included<strong>${sites.length}</strong></div></div>`,
    'Reporting boundaries and methodology': `<table><tbody><tr><th>Organisation</th><td>${escapeHtml(organisation)}</td></tr><tr><th>Boundary approach</th><td>${escapeHtml(setup.boundaryMethod)}</td></tr><tr><th>Boundary coverage</th><td>${escapeHtml(setup.boundary)}</td></tr><tr><th>Base year</th><td>${escapeHtml(String(setup.boundaryBaseYear))}</td></tr><tr><th>Effective from</th><td>${escapeHtml(setup.boundaryEffectiveFrom || 'Not recorded')}</td></tr><tr><th>Calculation run</th><td>${escapeHtml(run?.id ?? 'No current run')}</td></tr><tr><th>Factor library / version</th><td>${escapeHtml(run ? `${run.factorLibrary} · ${run.factorVersion}` : 'Not available')}</td></tr><tr><th>GWP basis</th><td>${escapeHtml(run?.gwpSet ?? 'Not recorded')}</td></tr></tbody></table>`,
    'Emissions inventory and analytics': `<h3>Emissions by scope</h3><table><thead><tr><th>Scope</th><th class="num">Approved emissions (tCO₂e)</th><th class="num">Share</th></tr></thead><tbody>${scopeTotals.map(item => `<tr><td>${scopeName(item.scope)}</td><td class="num">${ledgerNumber(item.value)}</td><td class="num">${total ? `${(item.value / total * 100).toFixed(1)}%` : '—'}</td></tr>`).join('')}</tbody></table><figure>${chart}<figcaption>Figure 1. Monthly approved emissions, FY ${filters.year} (tCO₂e).</figcaption></figure><h3>Approved activity record register</h3><table><thead><tr><th>Record</th><th>Facility</th><th>Source</th><th>Scope</th><th>Period</th><th class="num">tCO₂e</th></tr></thead><tbody>${rowsTable || '<tr><td colspan="6">No approved records in this package.</td></tr>'}</tbody></table>`,
    'Mitigation measures and roadmap': kind === 'ghg' ? `<p>No mitigation measures, targets, production data or abatement assumptions were present in the submitted records. Add approved roadmap inputs before issuing a quantified pathway.</p><table><thead><tr><th>Measure / target</th><th>Owner</th><th>Target date</th><th>Estimated reduction</th></tr></thead><tbody><tr><td colspan="4">No approved mitigation measures recorded.</td></tr></tbody></table>` : `<p>Reduction measures and production-normalised intensity values were not present in the submitted package. The compliance report does not infer production or compliance performance.</p><table><thead><tr><th>Measure</th><th>Implementation status</th><th>Reduction evidence</th></tr></thead><tbody><tr><td colspan="3">No approved measures recorded.</td></tr></tbody></table>`,
    'Evidence, references and annexes': `<p>Evidence references are listed from the submitted inventory package. File contents are not embedded in this report preview.</p><table><thead><tr><th>Record</th><th>Facility</th><th>Evidence reference</th><th>Method</th></tr></thead><tbody>${approved.map(row => `<tr><td>${escapeHtml(row.id)}</td><td>${escapeHtml(siteFor(row).name)}</td><td>${escapeHtml(row.evidenceName ?? (row.evidence ? 'Evidence attached' : 'Missing'))}</td><td>${escapeHtml(row.method)}</td></tr>`).join('') || '<tr><td colspan="4">No approved record evidence references.</td></tr>'}</tbody></table>${kind === 'ccts' ? '<h3>Statutory document register</h3><table><thead><tr><th>Document</th><th>Preparation / issue responsibility</th><th>Package status</th></tr></thead><tbody><tr><td>Applicable BEE pro forma</td><td>Organisation / authorised reporting process</td><td>Not supplied in this package</td></tr><tr><td>E2, Form A and Form D (where applicable)</td><td>Organisation / applicable scheme process</td><td>Not supplied in this package</td></tr><tr><td>Form B and independent verification report</td><td>Authorised verifier or issuing body</td><td>See signed verification document separately</td></tr></tbody></table><p class="note">This report is a supporting summary and does not replace prescribed statutory submissions or forms. Populate applicable forms only from validated source data.</p>' : ''}`,
    'Verification and sign-off details': `<table><tbody><tr><th>Report package</th><td>Demo preview v${version}.0</td></tr><tr><th>Reporting period</th><td>FY ${filters.year}</td></tr><tr><th>Recorded demo outcome</th><td>${escapeHtml(conclusion || 'Not recorded')}</td></tr><tr><th>Calculation run</th><td>${escapeHtml(run?.id ?? 'Not available')}</td></tr><tr><th>Record status</th><td>${approved.length} approved of ${rows.length} submitted records</td></tr><tr><th>Signed verifier document</th><td>Not provided or validated in this prototype</td></tr></tbody></table><p class="note">This generated inventory report is not itself an assurance statement, government certificate or statutory filing.</p>`,
  };
  const title = kind === 'ghg' ? 'GHG inventory & emission reduction roadmap' : 'CCTS annual compliance report';
  const selectedBody = sections.map((section, index) => `<section><h2>${index + 1}. ${escapeHtml(section)}</h2>${sectionBody[section]}</section>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Demo preview · ${escapeHtml(title)} · ${escapeHtml(organisation)} · FY ${filters.year}</title><style>
    @page{size:A4;margin:22mm}*{box-sizing:border-box}body{margin:0;color:#261C2D;background:#fff;font:12pt/1.48 "Times New Roman",Liberation Serif,serif}header{border-top:7px solid #6A00FF;padding:24px 0 16px}header small{color:#62496a;font:11pt "IBM Plex Sans",Arial,sans-serif}h1{margin:12px 0 8px;font:32pt/1.1 "IBM Plex Sans",Arial,sans-serif;color:#261C2D}h2{margin:0 0 14px;padding-bottom:7px;border-bottom:2px solid #FF5A00;font:23pt/1.2 "IBM Plex Sans",Arial,sans-serif;break-after:avoid}h3{font:15pt "IBM Plex Sans",Arial,sans-serif;break-after:avoid}section{margin:24px 0;break-inside:avoid}p{margin:8px 0 12px}table{width:100%;border-collapse:collapse;font-size:10pt;margin:12px 0 18px}th,td{padding:7px 8px;border-bottom:1px solid #ddd5e2;text-align:left;vertical-align:top}thead th{background:#F5F2F8;font-family:"IBM Plex Sans",Arial,sans-serif}tbody tr:nth-child(even){background:#faf9fb}.num{text-align:right;font-variant-numeric:tabular-nums}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:18px 0}.metrics div{padding:12px;background:#F5F2F8}.metrics strong{display:block;margin-top:4px;font:15pt "IBM Plex Sans",Arial,sans-serif}figure{margin:12px 0 18px;break-inside:avoid}svg{width:100%;height:auto}svg text{font:10px Arial, sans-serif;fill:#62496a}figcaption{font-size:10pt;color:#62496a}.note{padding:10px 12px;border-left:3px solid #FF5A00;background:#F5F2F8}.footer{margin-top:32px;padding-top:9px;border-top:1px solid #d8cedd;color:#62496a;font:9pt Arial,sans-serif}.cover{min-height:235mm;display:flex;flex-direction:column;justify-content:space-between;break-after:page}.cover-mark{width:94px;height:44px;object-fit:contain}.cover-accent{width:54px;height:5px;background:#FF5A00;margin-top:22px}@media print{a{color:inherit;text-decoration:none}}
  </style></head><body><header class="cover"><div><small>TULA CARBON · DEMO REPORT PREVIEW</small><h1>${escapeHtml(title)}</h1><p>${escapeHtml(organisation)}<br>FY ${filters.year} · Package v${version}.0</p><p class="note"><strong>DEMO PREVIEW — NOT AN OFFICIAL REPORT, ASSURANCE STATEMENT, CERTIFICATE OR STATUTORY FILING.</strong> Sample data only; verifier credentials, signatures and source files are not validated.</p><div class="cover-accent"></div></div><div><p>Reporting basis: ${approved.length} approved records · ${ledgerNumber(total)} tCO₂e</p><p>Recorded workflow outcome: ${escapeHtml(conclusion || 'Not recorded')}</p><div class="footer">Generated from local prototype data · ${new Date().toLocaleDateString()}</div></div></header>${selectedBody}<footer class="footer">DEMO PREVIEW · Tula Carbon · ${escapeHtml(organisation)} · FY ${filters.year} · Package v${version}.0 · Not for regulatory submission</footer></body></html>`;
}

export function VerifierReportBuilder({ organisation, rows, filters, setup, run, version, conclusion, packageReady, released, onRelease }: {
  organisation: string; rows: DemoRecord[]; filters: LedgerFilters; setup: OrganisationSetupState; run?: DemoCalculationRun;
  version: number; conclusion: string; packageReady: boolean; released: string[]; onRelease: (name: string) => void;
}) {
  const [kind, setKind] = useState<ReportKind>('ghg');
  const [sections, setSections] = useState<string[]>([...reportSections]);
  const [generated, setGenerated] = useState(false);
  const [notice, setNotice] = useState('');
  const title = kind === 'ghg' ? 'GHG inventory & emission reduction roadmap' : 'CCTS annual compliance report';
  const html = useMemo(() => reportHtml({ kind, sections, organisation, rows, filters, setup, run, version, conclusion }), [kind, sections, organisation, rows, filters, setup, run, version, conclusion]);
  const readyToRelease = packageReady && !!conclusion && rows.length > 0;
  const canGenerate = rows.length > 0 && sections.length > 0;
  const downloadWord = () => {
    if (!generated) return;
    const blob = new Blob([html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${kind === 'ghg' ? 'Tula_GHG_Inventory_Roadmap' : 'Tula_CCTS_Compliance_Report'}_FY${filters.year}.doc`; anchor.click(); URL.revokeObjectURL(url);
    setNotice('Editable Word report downloaded.');
  };
  const preview = () => {
    if (!generated) return;
    const popup = window.open('', '_blank', 'width=980,height=760');
    if (!popup) { setNotice('Allow pop-ups to preview and print the report.'); return; }
    popup.document.open(); popup.document.write(html.replace('</body>', '<script>window.onload=()=>window.print()<\/script></body>')); popup.document.close();
    setNotice('Print preview opened. Choose Save as PDF in the print dialog.');
  };
  return <section className="reviewer-panel verifier-report-builder" aria-labelledby="verifier-report-title">
    <div className="reviewer-section-heading"><div><h3 id="verifier-report-title">Prepare report preview</h3></div><Status tone={readyToRelease ? 'success' : 'warning'}>{readyToRelease ? 'Ready to prepare' : 'Package checks required'}</Status></div>
    <div className="verifier-report-types" role="radiogroup" aria-label="Report type">
      <label data-selected={kind === 'ghg'}><input type="radio" name="report-type" checked={kind === 'ghg'} onChange={() => { setKind('ghg'); setGenerated(false); }} /><span><strong>GHG inventory &amp; reduction roadmap</strong><small>Organisation-level · inventory, analytics and roadmap</small></span></label>
      <label data-selected={kind === 'ccts'}><input type="radio" name="report-type" checked={kind === 'ccts'} onChange={() => { setKind('ccts'); setGenerated(false); }} /><span><strong>CCTS annual compliance report</strong><small>Plant-level · emissions and compliance summary</small></span></label>
    </div>
    <dl className="verifier-report-meta"><div><dt>Organisation</dt><dd>{organisation}</dd></div><div><dt>Reporting period</dt><dd>FY {filters.year}</dd></div><div><dt>Facilities</dt><dd>{new Set(rows.filter(row => row.status === 'Approved').map(row => row.site)).size}</dd></div><div><dt>Approved records</dt><dd>{rows.filter(row => row.status === 'Approved').length} of {rows.length}</dd></div></dl>
    <fieldset className="verifier-report-sections"><legend>Report sections</legend>{reportSections.map(section => <label key={section}><input type="checkbox" checked={sections.includes(section)} onChange={event => { setSections(current => event.target.checked ? [...current, section] : current.filter(item => item !== section)); setGenerated(false); }} /><span>{section}</span></label>)}</fieldset>
    <div className="verifier-report-notice" role="note"><FileText size={18} aria-hidden="true"/><span>Prototype output uses local sample records. It is not an official verification report or assurance statement. CCTS output is a supporting preview; prescribed forms and authorised sign-off remain separate.</span></div>
    {released.length > 0 && <div className="verifier-released-reports" role="status"><strong>Demo releases recorded in this browser</strong>{released.map(item => <span key={item}>{item}</span>)}</div>}
    {notice && <p className="reviewer-notice" role="status">{notice}</p>}
    <div className="verifier-report-actions"><Button disabled={!canGenerate} onClick={() => { setGenerated(true); setNotice('Demo report preview prepared from the records currently in the submitted package.'); }}>Prepare preview</Button><Button variant="secondary" disabled={!generated} onClick={preview}><Eye size={16} aria-hidden="true"/> Preview / save PDF</Button><Button variant="secondary" disabled={!generated} onClick={downloadWord}><Download size={16} aria-hidden="true"/> Download Word</Button><Button variant="tertiary" disabled={!generated || !readyToRelease} onClick={() => { onRelease(`${title} · FY ${filters.year} · v${version}.0`); setNotice('Demo release recorded in this browser. No report was sent or signed.'); }}>Record demo release</Button></div>
    {!readyToRelease && <p className="verifier-report-gate">Release unlocks after verification is complete, a current calculation is available, and an outcome is recorded.</p>}
    {kind === 'ccts' && <p className="verifier-report-gate">Production and emissions intensity are not in the submitted records; they will be identified as unavailable in the report.</p>}
  </section>;
}
