import { useRef, useState, type CSSProperties } from 'react';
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
import { ConnectedStackedArea, SegmentedDonut, StripedBarChart, type ChartSeries } from '../charts/AnalyticsCharts';
import type { DashboardPage } from './navigation';

const axisNumber = new Intl.NumberFormat('en', { notation: 'compact' }).format;

const signedPercent = new Intl.NumberFormat('en', {
  style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero',
}).format;

export function Overview({ page, data, rows: selected, allRows, filters, closed, stale, scenario, onFilterChange }: {
  page: DashboardPage; data: YearEmissionsData; rows: DemoRecord[]; allRows: DemoRecord[];
  filters: LedgerFilters; closed: boolean; stale: boolean; scenario: ApprovalScenario; onFilterChange: (filters: LedgerFilters) => void;
}) {
  const charts = useRef<HTMLDivElement>(null);
  const chartsInView = useInView(charts, { once: true, amount: 'some' });
  const rows = reportingRows(selected, filters.basis);
  const comparison = comparisonFilters(filters);
  const previousRows = comparison ? reportingRows(filterLedger(allRows, comparison), filters.basis) : [];
  const previousTotal = previousRows.length ? sumTonnes(previousRows, filters.basis) : undefined;
  const memoTotal = (records: DemoRecord[]) =>
    records.reduce((sum, row) => sum + Math.round((row.biogenicMemo ?? 0) * 1000), 0) / 1000;
  const scope2 = (records: DemoRecord[]) => records.filter(row => sourceFor(row).scope === 'scope2');
  const scope1 = (records: DemoRecord[]) => records.filter(row => sourceFor(row).scope === 'scope1');
  const highlightMetrics = [
    { label: 'Scope 1 · Direct', unit: 'tCO₂e', value: (records: DemoRecord[]) => sumTonnes(scope1(records), 'location') },
    { label: 'Scope 2 · Location', unit: 'tCO₂e', value: (records: DemoRecord[]) => sumTonnes(scope2(records), 'location') },
    { label: 'Scope 2 · Market', unit: 'tCO₂e', value: (records: DemoRecord[]) => scope2(records).some(row => row.market === undefined) ? undefined : sumTonnes(scope2(records), 'market') },
    { label: 'Biogenic CO₂ memo', unit: 'tCO₂', value: memoTotal },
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
            <h2 id="gross-label" className="hero-label">Gross emissions</h2>
            <span className="dashboard-period">
              {filters.from && filters.to ? `${filters.from} to ${filters.to}` : `FY ${filters.year}`}
            </span>
            {previousTotal !== undefined && previousTotal !== 0 && rows.length > 0 &&
              <p className="year-comparison"><strong>{signedPercent((data.totalEmissions - previousTotal) / previousTotal)}</strong> vs {comparison?.year}</p>}
          </div>
          <div className="hero-reading"><p className="hero-value">{ledgerNumber(data.totalEmissions)}</p>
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
          <div className="overview-record-actions">
            <ActionLink variant="primary" href={ledgerLink('records', filters)}>View activity records</ActionLink>
            <ReportingFilterDialog filters={filters} onChange={onFilterChange} page={page} />
          </div>
          <Button variant="secondary" disabled={!rows.length} onClick={() => downloadLedger(rows, filters)}>Export CSV</Button>
        </div>
      </div>
    </section>
    {rows.length ? <>
      <section className="annual-highlights analytics-panel-shell" aria-labelledby="annual-highlights-title">
        <div className="highlights-panel analytics-panel">
          <h2 id="annual-highlights-title">Carbon emissions highlights</h2>
          <dl className="highlights-grid">
            {highlightMetrics.map(({ label, unit, value }) => <HighlightMetric key={label} label={label} unit={unit}
              current={value(rows)} previous={previousRows.length ? value(previousRows) : undefined} />)}
          </dl>
        </div>
      </section>
      <EmissionsBento data={data} filters={filters} key={JSON.stringify(filters)} />
      <div ref={charts} className="overview-chart-grid" data-in-view={chartsInView}>
        <section className="workspace-section overview-analysis analytics-panel-shell">
          <div className="analytics-panel">
            <EmissionsChart key={JSON.stringify(filters)} title="Scope 1 by month" periodLabel="Month" columns series={monthlyScope1} />
          </div>
        </section>
        <EmissionTimeline data={data} key={JSON.stringify(filters)} />
      </div>
    </> : null}
  </>;
}

function HighlightMetric({ label, unit, current, previous }: { label: string; unit: string; current?: number; previous?: number }) {
  const delta = current !== undefined && previous !== undefined ? Math.round((current - previous) * 1000) / 1000 : undefined;
  return <div className="highlight-metric">
    <dt>{label}</dt>
    <dd>
      <div className="highlight-reading">
        <strong className="highlight-value">{current === undefined ? 'Unavailable' : ledgerNumber(current)}</strong>
        <span className="highlight-unit">{unit}{unit === 'tCO₂' && ' · Outside gross emissions'}</span>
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
  const statusColors: Record<string, string> = { Approved: 'var(--status-success)', 'Awaiting review': 'var(--status-warning)', Estimated: 'var(--status-info)', Draft: 'var(--status-inactive)', Returned: 'var(--status-error)' };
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
  const basisComparison: ChartSeries[] = [
    { id: 'location', label: 'Location-based', color: 'var(--action-primary)', values: ledgerScopes.map(scope => sumTonnes(rows.filter(row => sourceFor(row).scope === scope), 'location')) },
    { id: 'market', label: 'Market-based', color: 'var(--scope-2)', values: ledgerScopes.map(scope => sumTonnes(rows.filter(row => sourceFor(row).scope === scope), 'market')) },
  ];

  if (!selected.length) return <EmptyInventory allRows={allRows} filters={filters} page="trends" />;
  if (!rows.length) return <EmptyState heading="No trend figures available" description="Review excluded records or broaden the reporting filters to see emissions analytics." action={{ href: ledgerLink('records', filters), label: 'Review activity records' }} />;

  const approvedPercent = Math.round(approvedCount / rows.length * 100);
  const evidencePercent = Math.round(evidenceCount / rows.length * 100);

  return <div className="trends-analytics">
    <header className="trends-hero"><h2>Emissions trends</h2><div className="trends-hero-meta"><Status tone={closed ? 'success' : 'info'}>{closed ? 'Closed' : 'Open'}</Status><span>FY {filters.year} · {filters.basis === 'location' ? 'Location-based' : 'Market-based'}</span></div></header>
    <section className="trends-kpis" aria-label="Reporting summary">
      <article><span>Reportable emissions</span><strong>{ledgerNumber(currentTotal)} <small>tCO₂e</small></strong></article>
      <article><span>Change vs {previousLabel}</span><strong className={delta > 0 ? 'is-up' : 'is-down'}>{deltaPct === null ? '—' : `${delta > 0 ? '+' : ''}${deltaPct.toFixed(1)}%`}</strong>{deltaPct === null && <Status tone="inactive">No comparison data</Status>}</article>
      <article><span>Approved records</span><strong>{approvedCount}<small> / {rows.length}</small></strong><div className="trends-kpi-track" role="progressbar" aria-label="Approved records" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={approvedCount}><i style={{ width: `${approvedPercent}%` }} /></div></article>
      <article><span>Records with evidence</span><strong>{evidenceCount}<small> / {rows.length}</small></strong><div className="trends-kpi-track" role="progressbar" aria-label="Records with evidence" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={evidenceCount}><i style={{ width: `${evidencePercent}%` }} /></div></article>
    </section>
    <div className="trends-chart-grid">
      <section className="trends-card trends-card--wide" aria-labelledby="trends-monthly-title"><div className="trends-card-heading"><h3 id="trends-monthly-title">Monthly emissions by scope</h3><span className="trends-unit">tCO₂e</span></div><ConnectedStackedArea labels={monthLabels} series={monthlySeries} /></section>
      <section className="trends-card" aria-labelledby="trends-mix-title"><div className="trends-card-heading"><h3 id="trends-mix-title">Emissions mix</h3></div><SegmentedDonut data={scopeCurrent.map(item => ({ label: item.label, value: item.value, color: scopeColors[item.id] }))} totalLabel="tCO₂e" unit="tCO₂e" /></section>
      <section className="trends-card trends-card--wide" aria-labelledby="trends-period-title"><div className="trends-card-heading"><h3 id="trends-period-title">Monthly comparison</h3><Status tone={previousRows.length ? 'success' : 'warning'}>{previousRows.length ? 'Comparable' : 'No prior data'}</Status></div>{previousRows.length ? <StripedBarChart labels={monthLabels} series={comparisonSeries} height={210} /> : <p className="trends-empty-inline">No records are available for {previousLabel}.</p>}</section>
      <section className="trends-card" aria-labelledby="trends-workflow-title"><div className="trends-card-heading"><h3 id="trends-workflow-title">Record status</h3></div><SegmentedDonut data={statusCounts} totalLabel="records" unit="records" /></section>
      <section className="trends-card" aria-labelledby="trends-method-title"><div className="trends-card-heading"><h3 id="trends-method-title">Calculation method</h3></div><SegmentedDonut data={methodCounts} totalLabel="records" unit="records" /></section>
      <section className="trends-card trends-card--wide" aria-labelledby="trends-scope-title"><div className="trends-card-heading"><h3 id="trends-scope-title">Scope comparison</h3><Status tone="info">{filters.comparison === 'baseline' ? `Baseline · ${filters.baselineYear}` : 'Prior period'}</Status></div><StripedBarChart labels={ledgerScopes.map(scopeName)} series={scopeComparison} height={190} /></section>
      <section className="trends-card" aria-labelledby="trends-sources-title"><div className="trends-card-heading"><h3 id="trends-sources-title">Largest sources</h3><span className="trends-unit">tCO₂e</span></div><div className="trends-ranking">{sourceCurrent.slice(0, 6).map(item => <div key={item.id}><span>{item.label}</span><strong>{ledgerNumber(item.value)}</strong><i><b style={{ width: `${Math.max(2, item.value / Math.max(currentTotal, 1) * 100)}%` }} /></i></div>)}</div></section>
      <section className="trends-card" aria-labelledby="trends-facilities-title"><div className="trends-card-heading"><h3 id="trends-facilities-title">Facility contribution</h3><span className="trends-unit">tCO₂e</span></div><div className="trends-ranking">{siteCurrent.slice(0, 6).map(item => <div key={item.id}><span>{item.label}</span><strong>{ledgerNumber(item.value)}</strong><i><b style={{ width: `${Math.max(2, item.value / Math.max(currentTotal, 1) * 100)}%` }} /></i></div>)}</div></section>
      <section className="trends-card trends-card--full"><div className="trends-card-heading"><h3>Period change by scope</h3></div><div className="table-scroll"><table><thead><tr><th scope="col">Scope</th><th scope="col" className="numeric">{previousLabel} · tCO₂e</th><th scope="col" className="numeric">FY {filters.year} · tCO₂e</th><th scope="col" className="numeric">Change · tCO₂e</th><th scope="col" className="numeric">Change</th></tr></thead><tbody>{ledgerScopes.map(scope => { const before = sumTonnes(previousRows.filter(row => sourceFor(row).scope === scope), filters.basis); const now = sumTonnes(rows.filter(row => sourceFor(row).scope === scope), filters.basis); const change = now - before; return <tr key={scope}><th scope="row">{scopeName(scope)}</th><td className="numeric">{ledgerNumber(before)}</td><td className="numeric">{ledgerNumber(now)}</td><td className="numeric">{change > 0 ? '+' : ''}{ledgerNumber(change)}</td><td className="numeric">{before ? `${change > 0 ? '+' : ''}${((change / before) * 100).toFixed(1)}%` : '—'}</td></tr>; })}</tbody></table></div><div className="trends-footer">{stale && <Status tone="warning">Calculation needs updating</Status>}{scenario !== 'standard' && <Status tone="warning">Partial coverage</Status>}<Button variant="secondary" onClick={() => downloadLedger(rows, filters)}>Export records</Button></div><LedgerCompleteness rows={selected} included={rows} filters={filters} closed={closed} stale={stale} fixtureCoverage={scenario !== 'standard'} /></section>
      <section className="trends-card trends-card--full"><div className="trends-card-heading"><h3>Location- vs market-based emissions</h3></div><StripedBarChart labels={ledgerScopes.map(scopeName)} series={basisComparison} height={190} /></section>
    </div>
  </div>;
}
