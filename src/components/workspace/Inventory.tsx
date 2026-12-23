import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useInView } from 'motion/react';
import { comparisonFilters, downloadLedger, filterLedger, ledgerLink, ledgerNumber, ledgerScopes, ledgerSites, ledgerSources, scopeName, sourceFor, sumTonnes, tonnesFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import { type ApprovalScenario } from '../../data/approvalScenarios';
import { projectEmissions } from '../../data/intelligenceData';
import type { YearEmissionsData } from '../../types';
import { ActionLink, Button, InputField, SelectField, Status } from './Controls';
import { EmissionTimeline } from './EmissionTimeline';
import { EmissionsBento } from './EmissionsBento';
import { ReportingFilterDialog } from './ReportingFilters';
import { EmptyInventory, EmptyState, LedgerCompleteness, reportingRows } from './ReportingState';
import { ConnectedStackedArea, StripedBarChart, type ChartSeries } from '../charts/AnalyticsCharts';
import type { DashboardPage } from './navigation';
import type { DemoRole } from './profiles';

const axisNumber = new Intl.NumberFormat('en', { notation: 'compact' }).format;

const signedPercent = new Intl.NumberFormat('en', {
  style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero',
}).format;
export function Overview({ page, data, rows: selected, allRows, filters, closed, stale, scenario, role = 'Tenant Admin', onFilterChange }: {
  page: DashboardPage; data: YearEmissionsData; rows: DemoRecord[]; allRows: DemoRecord[];
  filters: LedgerFilters; closed: boolean; stale: boolean; scenario: ApprovalScenario; role?: DemoRole; onFilterChange: (filters: LedgerFilters) => void;
}) {
  const charts = useRef<HTMLDivElement>(null);
  const scopeDialog = useRef<HTMLDialogElement>(null);
  const [activeScope, setActiveScope] = useState<'scope1' | 'scope2' | null>(null);
  const [activeInsight, setActiveInsight] = useState(0);
  useEffect(() => {
    if (activeScope) scopeDialog.current?.showModal();
  }, [activeScope]);
  const chartsInView = useInView(charts, { once: true, amount: 'some' });
  const rows = reportingRows(selected, filters.basis);
  const selectedTotal = rows.length ? sumTonnes(rows, filters.basis) : 0;
  const scopeTotals = ledgerScopes.map(scope => {
    const scopeFilters = { ...filters, scope: '', source: filters.scope ? '' : filters.source, category: filters.scope ? '' : filters.category };
    const scopeRows = reportingRows(filterLedger(allRows, scopeFilters).filter(row => sourceFor(row).scope === scope), filters.basis);
    return { scope, rows: scopeRows, total: sumTonnes(scopeRows, filters.basis) };
  });
  const comparison = comparisonFilters(filters);
  const previousRows = comparison ? reportingRows(filterLedger(allRows, comparison), filters.basis) : [];
  const previousTotal = previousRows.length ? sumTonnes(previousRows, filters.basis) : undefined;
  const siteContributions = ledgerSites.map(site => {
    const siteRows = rows.filter(row => row.site === site.id);
    const comparisonRows = previousRows.filter(row => row.site === site.id);
    return {
      name: site.name,
      total: sumTonnes(siteRows, filters.basis),
      reduction: sumTonnes(comparisonRows, filters.basis) - sumTonnes(siteRows, filters.basis),
    };
  }).sort((a, b) => b.total - a.total);
  const topSite = siteContributions[0] ?? { name: 'Your site', total: 0, reduction: 0 };
  const largestReduction = [...siteContributions].filter(site => site.reduction > 0).sort((a, b) => b.reduction - a.reduction)[0];
  const topSource = ledgerSources.map(source => ({
    name: source.name,
    total: sumTonnes(rows.filter(row => sourceFor(row).id === source.id), filters.basis),
  })).sort((a, b) => b.total - a.total)[0] ?? { name: 'Reported activity', total: 0 };
  const formatInsightAmount = (value: number) => new Intl.NumberFormat('en', { maximumFractionDigits: 0 }).format(value);
  const overviewInsights = [
    `${topSite.name} contributes ${selectedTotal ? Math.round(topSite.total / selectedTotal * 100) : 0}% of reported emissions.`,
    largestReduction
      ? `${largestReduction.name} reduced emissions by ${formatInsightAmount(largestReduction.reduction)} tCO₂e vs comparison.`
      : `${topSite.name} contributes ${formatInsightAmount(topSite.total)} tCO₂e this year.`,
    `${topSource.name} is a key emissions contributor across sites.`,
    `Review ${topSource.name} at ${topSite.name} for reduction potential.`,
  ];
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setActiveInsight(index => (index + 1) % overviewInsights.length), 4200);
    return () => window.clearInterval(timer);
  }, []);
  const memoTotal = (records: DemoRecord[]) =>
    records.reduce((sum, row) => sum + Math.round((row.biogenicMemo ?? 0) * 1000), 0) / 1000;
  const scope2 = (records: DemoRecord[]) => records.filter(row => sourceFor(row).scope === 'scope2');
  const scope1 = (records: DemoRecord[]) => records.filter(row => sourceFor(row).scope === 'scope1');
  const highlightMetrics = [
    { label: 'Scope 1 · Direct', unit: 'tCO₂e', value: (records: DemoRecord[]) => sumTonnes(scope1(records), 'location'), scope: 'scope1' as const, glass: 'purple' as const },
    { label: 'Scope 2 · Location', unit: 'tCO₂e', value: (records: DemoRecord[]) => sumTonnes(scope2(records), 'location'), scope: 'scope2' as const, glass: 'neutral' as const },
    { label: 'Scope 2 · Market', unit: 'tCO₂e', value: () => {
      const records = scopeTotals.find(item => item.scope === 'scope2')?.rows ?? [];
      return records.some(row => row.market === undefined) ? undefined : sumTonnes(records, 'market');
    }, glass: 'orange' as const },
    { label: 'Biogenic CO₂ memo', unit: 'tCO₂', value: memoTotal, glass: 'neutral' as const },
  ];
  const monthlyScope1 = data.monthly.map(month => ({ period: month.month, value: month.scope1 }));
  const missingMarket = filters.basis === 'market' && selected.some(row => sourceFor(row).scope === 'scope2' && tonnesFor(row, 'market') === undefined);

  const returned = selected.filter(row => row.status === 'Returned');
  const gap = returned.every(row => tonnesFor(row, filters.basis) !== undefined) ? sumTonnes(returned, filters.basis) : undefined;


  return <>
    <section className="inventory-hero" aria-label="Gross emissions overview">
      <div className="hero-layout">
        {rows.length ? <div>
          <div className="dashboard-hero-caption">
            <h2 id="gross-label" className="hero-label">{filters.scope ? `${scopeName(filters.scope as typeof ledgerScopes[number])} emissions` : 'Gross emissions'}</h2>
            <span className="dashboard-period">
              {filters.from && filters.to ? `${filters.from} to ${filters.to}` : `FY ${filters.year}`}
            </span>
            {previousTotal !== undefined && previousTotal !== 0 && rows.length > 0 &&
              <p className="year-comparison"><strong>{signedPercent((selectedTotal - previousTotal) / previousTotal)}</strong> vs {comparison?.year}</p>}
          </div>
          <div className="hero-reading"><p className="hero-value">{ledgerNumber(selectedTotal)}</p>
            <div className="hero-context"><span className="hero-unit">tCO₂e</span></div>
          </div>
          {scenario === 'complete' && closed && <p className="metadata">Period closed.</p>}
          {scenario === 'partial' && <p className="metadata">
            Reported emissions so far. <a href={ledgerLink('sites', filters)}>See facility coverage</a>.
          </p>}
          {!!returned.length && <p className="metadata">
            {gap === undefined ? 'An excluded amount is unavailable for this reporting basis.' : `${ledgerNumber(gap)} tCO₂e is recorded on returned entries outside the total.`}
            {' '}Returned records are excluded until resubmitted and approved. <a href={ledgerLink('records', { ...filters, status: 'Returned' })}>Review returned records</a>.
          </p>}
          {filters.comparison === 'target' ? <p className="metadata">No target configured.</p> :
            !!rows.length && previousTotal === undefined && <p className="metadata">Comparison period unavailable for these filters.</p>}
          {missingMarket && <p className="metadata">Partial data · Some electricity records have no market-based result.</p>}
        </div> : selected.length ? <EmptyState heading="No gross figure yet"
          description="Resolve returned records or missing results for the selected reporting basis."
          action={{ href: ledgerLink('records', filters), label: 'Review activity records' }} /> :
          <EmptyInventory allRows={allRows} filters={filters} page={page} setupProgress={scenario === 'day-one' ? `0 of ${ledgerSites.length} facilities set up` : undefined} setupAction={{ href: '#sites', label: 'Manage facilities' }} />}
        <div className="overview-controls">
          <div className="overview-controls-top">
            <div className="overview-record-actions">
              <ActionLink variant="primary" href={ledgerLink('records', filters)}>View activity records</ActionLink>
              {role === 'Tenant Admin' ? <ActionLink variant="secondary" href={ledgerLink('add-record', filters)}>Add a record</ActionLink> : <Button variant="secondary" disabled={!rows.length} onClick={() => downloadLedger(rows, filters)}>Export CSV</Button>}
            </div>
            <ReportingFilterDialog filters={filters} onChange={onFilterChange} page={page} role={role} />
          </div>
          {!!rows.length && <article className="overview-ai-insight" aria-labelledby="overview-ai-insight-title">
            <span className="overview-ai-insight-mark" aria-hidden="true">✦</span>
            <div className="overview-ai-insight-copy">
              <div className="overview-ai-insight-heading"><h3 id="overview-ai-insight-title">Tula AI insight</h3></div>
              <div className="overview-ai-insight-list"><p key={activeInsight}>{overviewInsights[activeInsight]}</p></div>
            </div>
          </article>}
        </div>
      </div>
    </section>
    {rows.length ? <>
      {!!filters.scope && <div className="scope-filter-context" role="status">
        {scopeName(filters.scope as typeof ledgerScopes[number])} filter active · Gross emissions and charts reflect this scope; scope highlights remain available for comparison.
      </div>}
      <section className="annual-highlights overview-highlights" aria-labelledby="annual-highlights-title">
        <div className="highlights-panel">
          <h2 id="annual-highlights-title">Carbon emissions highlights</h2>
          <dl className="highlights-grid">
            {highlightMetrics.map(({ label, unit, value, scope, glass }) => <HighlightMetric key={label} label={label} unit={unit} glass={glass}
              current={scope ? value(scopeTotals.find(item => item.scope === scope)?.rows ?? []) : value(rows)}
              previous={scope && comparison ? value(reportingRows(filterLedger(allRows, { ...comparison, scope, category: '' }), filters.basis)) : previousRows.length ? value(previousRows) : undefined}
              onClick={scope ? () => setActiveScope(scope) : undefined} />)}
          </dl>
        </div>
      </section>
      <EmissionsBento data={data} filters={filters} key={JSON.stringify(filters)}>
        <div ref={charts} className="overview-chart-grid" data-in-view={chartsInView}>
          <section className="workspace-section overview-analysis analytics-panel-shell">
            <div className="analytics-panel">
              <EmissionsChart key={JSON.stringify(filters)} title="Scope 1 by month" periodLabel="Month" columns series={monthlyScope1} />
            </div>
          </section>
          <EmissionTimeline data={data} key={JSON.stringify(filters)} />
        </div>
      </EmissionsBento>
      <dialog ref={scopeDialog} className="workspace-dialog scope-breakdown-dialog" aria-labelledby="scope-breakdown-title"
        onClose={() => setActiveScope(null)}>
        {activeScope && (() => {
          const activeScopeRows = scopeTotals.find(item => item.scope === activeScope)?.rows ?? [];
          const sourceGroups = ledgerSources.filter(source => source.scope === activeScope).map(source => ({
            source, rows: activeScopeRows.filter(row => row.source === source.id),
          })).filter(item => item.rows.length > 0);
          return <>
            <div className="scope-breakdown-heading"><div><p className="eyebrow">Carbon emissions highlights</p><h2 id="scope-breakdown-title">{scopeName(activeScope)} breakdown</h2></div>
              <button type="button" className="scope-breakdown-close" onClick={() => scopeDialog.current?.close()}><span aria-hidden="true">×</span>Close</button></div>
            <div className="scope-breakdown-summary">
              <div><span>Total emissions</span><strong>{ledgerNumber(sumTonnes(activeScopeRows, filters.basis))} <small>tCO₂e</small></strong></div>
              <div><span>Activity records</span><strong>{activeScopeRows.length}</strong></div>
            </div>
            <h3 className="scope-breakdown-subheading">Subcategory breakdown</h3>
            <div className="scope-breakdown-list" aria-label={`${scopeName(activeScope)} subcategories`}>
              {sourceGroups.length ? sourceGroups.map(({ source, rows: sourceRows }) => <div className="scope-breakdown-row" key={source.id}>
                <div><strong>{source.category || source.name}</strong><span>{source.category ? source.name : `${sourceRows.length} records`}</span></div>
                <strong>{ledgerNumber(sumTonnes(sourceRows, filters.basis))} <small>tCO₂e</small></strong>
                <a href={ledgerLink('records', { ...filters, scope: activeScope, source: source.id, category: '' })}>View records <span aria-hidden="true">→</span></a>
              </div>) : <p className="scope-breakdown-empty">No activity records for this scope in the selected reporting period.</p>}
            </div>
            <a className="scope-breakdown-all" href={ledgerLink('records', { ...filters, scope: activeScope, source: '', category: '' })}>View all {scopeName(activeScope)} activity records →</a>
          </>;
        })()}
      </dialog>
    </> : null}
  </>;
}

function HighlightMetric({ label, unit, current, previous, onClick, glass = 'neutral' }: { label: string; unit: string; current?: number; previous?: number; onClick?: () => void; glass?: 'neutral' | 'purple' | 'orange' }) {
  const delta = current !== undefined && previous !== undefined ? Math.round((current - previous) * 1000) / 1000 : undefined;
  return <div className={`highlight-metric${onClick ? ' is-drilldown' : ''}`} data-glass={glass}>
    <dt>{label}{onClick && <button type="button" className="highlight-scope-trigger" aria-haspopup="dialog" aria-label={`Open ${label} breakdown`} onClick={onClick}><span aria-hidden="true">↗</span></button>}</dt>
    <dd>
      <div className="highlight-reading">
        <strong className="highlight-value">{current === undefined ? 'Unavailable' : ledgerNumber(current)}</strong>
        <span className="highlight-unit">{unit}</span>
      </div>
      {delta !== undefined && <div className="reporting-highlight-comparison">
        <span className="metadata"><span className="highlight-delta">{delta > 0 ? '+' : ''}{ledgerNumber(delta)}</span> vs comparison</span>
      </div>}
    </dd>
  </div>;
}

type Period = string | number;
type SeriesRow = { period: Period; value: number; provisional?: boolean };

function EmissionsChart({ title, series, periodLabel = 'Year', columns = false, note }: { title: string; series: SeriesRow[]; periodLabel?: string; columns?: boolean; note?: string }) {
  const [pinned, setPinned] = useState<Period | null>(null);
  const [hovered, setHovered] = useState<Period | null>(null);
  const active = series.find(row => row.period === (hovered ?? pinned));
  const intervals = 4;
  const peak = Math.max(1, ...series.map(row => row.value));
  const step = 10 ** Math.floor(Math.log10(peak / intervals));
  const max = Math.ceil(peak / (step * intervals)) * step * intervals;
  const ticks = Array.from({ length: intervals + 1 }, (_, tick) => tick);

  return <figure className={columns ? "emissions-chart monthly-columns" : "emissions-chart"}>
    <figcaption>
      <span>{title} <span className="chart-unit">tCO₂e</span></span>
    </figcaption>
    <div className="chart-plot-scroll">
    <div className="plot" style={{ '--period-count': Math.max(1, series.length), '--period-width': series.length > 12 ? '48px' : '26px' } as CSSProperties}>
      <div className="axis" aria-hidden="true">{ticks.map(tick =>
        <span key={tick} style={{ "--tick-position": `${tick / intervals * 100}%` } as CSSProperties}>{axisNumber(max * tick / intervals)}</span>
      )}</div>
      {series.map(({ period, value, provisional }) => <div className="plot-row" key={period}>
        <span aria-hidden="true">{period}{provisional && <abbr title="Provisional"> (P)</abbr>}</span>
        <div className="plot-track">
          <button type="button" className="plot-mark" aria-label={`${period}: ${ledgerNumber(value)} tonnes CO₂ equivalent${provisional ? ', provisional' : ''}`}
            aria-pressed={pinned === period}
            onFocus={() => setHovered(period)} onBlur={() => setHovered(null)}
            onPointerEnter={() => setHovered(period)} onPointerLeave={() => setHovered(null)}
            onClick={() => setPinned(pinned === period ? null : period)}
            onKeyDown={event => {
              if (event.key === 'Escape') { setPinned(null); setHovered(null); }
            }}>
            <span className="plot-bar" data-provisional={provisional} style={{ "--bar-size": `${value / max * 100}%` } as CSSProperties}>
            </span>
          </button>
        </div>
      </div>)}
    </div>
    </div>
    <p className="chart-value-readout metadata">{active ? `${active.period} · ${ledgerNumber(active.value)} tCO₂e` : ''}</p>
    {note && <p className="chart-note">{note}</p>}
    <details>
      <summary>Chart data</summary>
      <div className="table-scroll" role="region" aria-label={`${title} data`} tabIndex={0}>
        <table>
          <caption className="visually-hidden">{title}</caption>
          <thead><tr><th scope="col">{periodLabel}</th><th scope="col" className="numeric">tCO₂e</th></tr></thead>
          <tbody>{series.map(({ period, value }) => <tr key={period}>
            <th scope="row">{period}</th><td className="numeric">{ledgerNumber(value)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </details>
  </figure>;
}

export function Trends({ rows: selected, allRows, filters, closed, stale, scenario }: { data: YearEmissionsData; rows: DemoRecord[]; allRows: DemoRecord[]; filters: LedgerFilters; closed: boolean; stale: boolean; scenario: ApprovalScenario }) {
  const rows = reportingRows(selected, filters.basis);
  const comparison = comparisonFilters(filters);
  const previousRows = comparison ? reportingRows(filterLedger(allRows, comparison), filters.basis) : [];
  const currentTotal = sumTonnes(rows, filters.basis);
  const priorTotal = sumTonnes(previousRows, filters.basis);
  const delta = currentTotal - priorTotal;
  const deltaPct = priorTotal ? delta / priorTotal * 100 : null;
  const previousLabel = comparison?.from ? `${comparison.from.slice(0, 4)} comparison` : `FY ${comparison?.year ?? filters.year - 1}`;
  const scopeColors: Record<string, string> = { scope1: 'var(--scope-1)', scope2: 'var(--scope-2)', scope3: 'var(--scope-3)' };
  const statusColors: Record<string, string> = { Approved: 'var(--status-success)', 'Awaiting review': 'var(--status-info)', Estimated: 'var(--status-warning)', Draft: 'var(--status-inactive)', Returned: 'var(--status-warning)' };
  const makeSeries = (records: DemoRecord[], key: 'scope' | 'site' | 'source', basis: LedgerFilters['basis']) => {
    const groups = key === 'scope' ? ledgerScopes.map(id => ({ id, label: scopeName(id), match: (row: DemoRecord) => sourceFor(row).scope === id })) :
      key === 'site' ? ledgerSites.map(site => ({ id: site.id, label: site.name, match: (row: DemoRecord) => row.site === site.id })) :
        ledgerSources.map(source => ({ id: source.id, label: source.name, match: (row: DemoRecord) => row.source === source.id }));
    return groups.map(group => ({ ...group, value: sumTonnes(records.filter(group.match), basis) })).filter(group => group.value > 0).sort((a, b) => b.value - a.value);
  };
  const scopeCurrent = makeSeries(rows, 'scope', filters.basis);
  const sourceCurrent = makeSeries(rows, 'source', filters.basis);
  const siteCurrent = makeSeries(rows, 'site', filters.basis);
  const chartGroups = new Map<string, DemoRecord[]>();
  rows.forEach(row => { const month = row.date.slice(5, 7); const list = chartGroups.get(month) ?? []; list.push(row); chartGroups.set(month, list); });
  const monthLabels = Array.from({ length: 12 }, (_, index) => new Date(2000, index, 1).toLocaleString('en', { month: 'short' }));
  const monthlySeries: ChartSeries[] = ledgerScopes.map(scope => ({ id: scope, label: scopeName(scope), color: scopeColors[scope], values: Array.from({ length: 12 }, (_, index) => sumTonnes((chartGroups.get(String(index + 1).padStart(2, '0')) ?? []).filter(row => sourceFor(row).scope === scope), filters.basis)) }));
  const comparisonGroups = new Map<string, DemoRecord[]>();
  previousRows.forEach(row => { const month = row.date.slice(5, 7); const list = comparisonGroups.get(month) ?? []; list.push(row); comparisonGroups.set(month, list); });
  const comparisonSeries: ChartSeries[] = [
    { id: 'comparison', label: previousLabel, color: 'var(--text-tertiary)', values: Array.from({ length: 12 }, (_, index) => sumTonnes(comparisonGroups.get(String(index + 1).padStart(2, '0')) ?? [], filters.basis)) },
    { id: 'current', label: `FY ${filters.year}`, color: 'var(--action-primary)', values: Array.from({ length: 12 }, (_, index) => sumTonnes(chartGroups.get(String(index + 1).padStart(2, '0')) ?? [], filters.basis)) },
  ];
  const statusCounts = ['Approved', 'Awaiting review', 'Estimated', 'Draft', 'Returned'].map(status => ({ label: status, value: rows.filter(row => row.status === status).length, color: statusColors[status] })).filter(item => item.value > 0);
  const methodCounts = ['Activity-based', 'Spend-based'].map((method, index) => ({ label: method, value: rows.filter(row => row.method === method).length, color: index ? 'var(--scope-2)' : 'var(--action-primary)' })).filter(item => item.value > 0);
  const approvedCount = rows.filter(row => row.status === 'Approved').length;
  const evidenceCount = rows.filter(row => row.evidence).length;
  const scopeComparison: ChartSeries[] = [
    { id: 'prior', label: previousLabel, color: 'var(--text-tertiary)', values: ledgerScopes.map(scope => sumTonnes(previousRows.filter(row => sourceFor(row).scope === scope), filters.basis)) },
    { id: 'current', label: `FY ${filters.year}`, color: 'var(--action-primary)', values: ledgerScopes.map(scope => sumTonnes(rows.filter(row => sourceFor(row).scope === scope), filters.basis)) },
  ];


  if (!selected.length) return <EmptyInventory allRows={allRows} filters={filters} page="trends" />;
  if (!rows.length) return <EmptyState heading="No trend figures available" description="Review excluded records or broaden the reporting filters to see emissions analytics." action={{ href: ledgerLink('records', filters), label: 'Review activity records' }} />;

  const approvedPercent = Math.round(approvedCount / rows.length * 100);
  const evidencePercent = Math.round(evidenceCount / rows.length * 100);

  const totalScope = Math.max(scopeCurrent.reduce((sum, item) => sum + item.value, 0), 1);
  const totalStatus = Math.max(statusCounts.reduce((sum, item) => sum + item.value, 0), 1);
  const totalMethod = Math.max(methodCounts.reduce((sum, item) => sum + item.value, 0), 1);
  const locationTotal = sumTonnes(rows, 'location');
  const marketTotal = sumTonnes(rows, 'market');
  const facilityCount = new Set(selected.map(row => row.site)).size;

  return <div className="trends-analytics trends-dashboard">
    <div className="trends-toolbar"><div className="trends-year-pair"><span>FY {filters.year}</span><span className="trends-vs">vs.</span><span>FY {filters.year - 1}</span></div><span className="trends-filter-context">{filters.site ? ledgerSites.find(site => site.id === filters.site)?.name ?? 'Selected site' : 'All sites'} <i aria-hidden="true" /> {filters.basis === 'location' ? 'Location-based' : 'Market-based'}</span></div>
    <section className="trends-kpis" aria-label="Reporting summary">
      <article><span>Reportable emissions</span><strong>{ledgerNumber(currentTotal)} <small>tCO₂e</small></strong><small className="trends-kpi-note">{rows.some(row => row.status !== 'Approved') ? 'Provisional' : 'Approved'} · {new Set(rows.map(row => row.site)).size} of {facilityCount} facilities reported · {selected.length - rows.length} excluded</small></article>
      <article><span>Change vs FY {filters.year - 1}</span><strong className={delta > 0 ? 'is-up' : 'is-down'}>{deltaPct === null ? '—' : `${delta > 0 ? '+' : ''}${deltaPct.toFixed(1)}%`}</strong></article>
      <article><span>Approved records</span><strong>{approvedCount}<small> / {rows.length}</small></strong><div className="trends-kpi-track" role="progressbar" aria-label="Approved records" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={approvedCount}><i style={{ width: `${approvedPercent}%` }} /></div></article>
      <article><span>Records with evidence</span><strong>{evidenceCount}<small> / {rows.length}</small></strong><div className="trends-kpi-track" role="progressbar" aria-label="Records with evidence" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={evidenceCount}><i style={{ width: `${evidencePercent}%` }} /></div></article>
    </section>
    <div className="trends-chart-grid trends-reference-grid">
      <section className="trends-card trends-card--wide" aria-labelledby="trends-monthly-title"><div className="trends-card-heading"><h3 id="trends-monthly-title">Monthly emissions by scope</h3><span className="trends-unit">tCO₂e</span></div><ConnectedStackedArea labels={monthLabels} series={monthlySeries} /></section>
      <section className="trends-card trends-card--mix" aria-labelledby="trends-mix-title"><div className="trends-card-heading"><h3 id="trends-mix-title">Emissions mix</h3></div><div className="trends-mix-bar" role="img" aria-label={scopeCurrent.map(item => `${item.label} ${Math.round(item.value / totalScope * 100)} percent`).join(', ')}>{scopeCurrent.map(item => <i key={item.id} style={{ width: `${item.value / totalScope * 100}%`, background: scopeColors[item.id] }} />)}</div><div className="trends-mix-list">{ledgerScopes.map(scope => { const value = scopeCurrent.find(item => item.id === scope)?.value ?? 0; return <div key={scope}><span><i style={{ background: scopeColors[scope] }} />{scopeName(scope)}</span><span>{ledgerNumber(value)}</span><span>{Math.round(value / totalScope * 100)}%</span></div>; })}</div></section>
      <section className="trends-card trends-card--wide" aria-labelledby="trends-period-title"><div className="trends-card-heading"><h3 id="trends-period-title">Monthly comparison</h3></div>{previousRows.length ? <StripedBarChart labels={monthLabels} series={comparisonSeries} height={190} /> : <p className="trends-empty-inline">No records are available for FY {filters.year - 1}.</p>}</section>
      <section className="trends-card trends-card--scope" aria-labelledby="trends-scope-title"><div className="trends-card-heading"><h3 id="trends-scope-title">Scope comparison</h3></div><div className="trends-dual-bars">{ledgerScopes.map((scope, index) => { const before = scopeComparison[0].values[index] ?? 0; const now = scopeComparison[1].values[index] ?? 0; const max = Math.max(...scopeComparison.flatMap(item => item.values), 1); return <div key={scope}><span>{scopeName(scope)}</span><div><i style={{ width: `${before / max * 100}%` }} /><i style={{ width: `${now / max * 100}%` }} /></div><small>{ledgerNumber(now)}</small></div>; })}<div className="trends-legend"><span><i />FY {filters.year - 1}</span><span><i />FY {filters.year}</span></div></div></section>
      <section className="trends-card" aria-labelledby="trends-sources-title"><div className="trends-card-heading"><h3 id="trends-sources-title">Largest sources</h3></div><div className="trends-ranking trends-ranking--inline">{sourceCurrent.slice(0, 6).map(item => <div key={item.id}><span>{item.label}</span><i><b style={{ width: `${Math.max(2, item.value / Math.max(currentTotal, 1) * 100)}%` }} /></i><strong>{ledgerNumber(item.value)} <small>tCO₂e</small></strong></div>)}</div></section>
      <section className="trends-card" aria-labelledby="trends-facilities-title"><div className="trends-card-heading"><h3 id="trends-facilities-title">Facility contribution</h3></div><div className="trends-ranking trends-ranking--inline trends-ranking--facility">{siteCurrent.slice(0, 6).map(item => <div key={item.id}><span>{item.label}</span><i><b style={{ width: `${Math.max(2, item.value / Math.max(currentTotal, 1) * 100)}%` }} /></i><strong>{ledgerNumber(item.value)} <small>tCO₂e</small> ({Math.round(item.value / Math.max(currentTotal, 1) * 100)}%)</strong></div>)}</div></section>
      <section className="trends-card trends-card--full trends-period-table"><div className="trends-card-heading"><h3>Period change by scope</h3><Button variant="secondary" onClick={() => downloadLedger(rows, filters)}>Export records</Button></div><div className="table-scroll"><table><thead><tr><th scope="col">Scope</th><th scope="col" className="numeric">FY {filters.year - 1} (tCO₂e)</th><th scope="col" className="numeric">FY {filters.year} (tCO₂e)</th><th scope="col" className="numeric">Change (tCO₂e)</th><th scope="col" className="numeric">Change</th></tr></thead><tbody>{ledgerScopes.map(scope => { const before = sumTonnes(previousRows.filter(row => sourceFor(row).scope === scope), filters.basis); const now = sumTonnes(rows.filter(row => sourceFor(row).scope === scope), filters.basis); const change = now - before; return <tr key={scope}><th scope="row">{scopeName(scope)}</th><td className="numeric">{ledgerNumber(before)}</td><td className="numeric">{ledgerNumber(now)}</td><td className="numeric">{change > 0 ? '+' : ''}{ledgerNumber(change)}</td><td className="numeric">{before ? `${change > 0 ? '+' : ''}${((change / before) * 100).toFixed(1)}%` : '—'}</td></tr>; })}</tbody></table></div></section>
    </div>
    <section className="trends-quality" aria-labelledby="trends-quality-title"><h2 id="trends-quality-title">Inventory quality</h2><div className="trends-quality-grid">
      <article className="trends-card"><h3>Record status</h3><div className="trends-quality-stack">{statusCounts.map(item => <i key={item.label} title={`${item.label}: ${item.value}`} style={{ width: `${item.value / totalStatus * 100}%`, background: item.color }} />)}</div><ul>{statusCounts.map(item => <li key={item.label}><span><i style={{ background: item.color }} />{item.label}</span><span>{item.value} ({Math.round(item.value / totalStatus * 100)}%)</span></li>)}</ul></article>
      <article className="trends-card"><h3>Calculation method</h3><div className="trends-quality-stack">{methodCounts.map(item => <i key={item.label} title={`${item.label}: ${item.value}`} style={{ width: `${item.value / totalMethod * 100}%`, background: item.color }} />)}</div><ul>{methodCounts.map(item => <li key={item.label}><span><i style={{ background: item.color }} />{item.label}</span><span>{item.value} ({Math.round(item.value / totalMethod * 100)}%)</span></li>)}</ul></article>
      <article className="trends-card"><h3>Scope 2 accounting basis</h3><div className="trends-basis-row"><span>Location-based</span><i><b style={{ width: `${locationTotal / Math.max(locationTotal, marketTotal, 1) * 100}%` }} /></i><strong>{ledgerNumber(locationTotal)} <small>tCO₂e</small></strong></div><div className="trends-basis-row"><span>Market-based</span><i><b style={{ width: `${marketTotal / Math.max(locationTotal, marketTotal, 1) * 100}%` }} /></i><strong>{ledgerNumber(marketTotal)} <small>tCO₂e</small></strong></div></article>
    </div></section>
    <section className="trends-quality-actions"><span>{closed ? 'Reporting period closed' : 'Reporting period open'}{stale ? ' · Calculation needs updating' : ''}{scenario !== 'standard' ? ' · Partial coverage' : ''}</span><Button variant="secondary" onClick={() => downloadLedger(rows, filters)}>Export records</Button></section>
  </div>;
}
