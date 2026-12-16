import { useRef, useState, type CSSProperties } from 'react';
import { useInView } from 'motion/react';
import { comparisonFilters, downloadLedger, filterLedger, ledgerLink, ledgerNumber, ledgerScopes, ledgerSites, ledgerSources, scopeName, sourceFor, sumTonnes, tonnesFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import { sampleReportingRange, type ApprovalScenario } from '../../data/approvalScenarios';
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
  const monthlyScope1 = data.monthly.map((month, index) => ({
    period: month.month, value: month.scope1,
    biogenic: Math.round(month.scope1 * (demoBiogenicShares[index % demoBiogenicShares.length] ?? 10) / 100),
  }));
  const samplePathway = Math.round(monthlyScope1.reduce((sum, row) => sum + row.value, 0) * .94 / Math.max(1, monthlyScope1.length));
  const missingMarket = filters.basis === 'market' && selected.some(row => sourceFor(row).scope === 'scope2' && tonnesFor(row, 'market') === undefined);

  const returned = selected.filter(row => row.status === 'Returned');
  const gap = returned.every(row => tonnesFor(row, filters.basis) !== undefined) ? sumTonnes(returned, filters.basis) : undefined;

  const range = scenario === 'blocked' && gap !== undefined ? sampleReportingRange(data.totalEmissions, gap) : undefined;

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
          {scenario === 'complete' && closed && <p className="metadata">Sample period closed 14 November.</p>}
          {scenario === 'partial' && <p className="metadata">
            Reported emissions so far. <a href={ledgerLink('sites', filters)}>See facility coverage</a>.
          </p>}
          {!!returned.length && <p className="metadata">
            {gap === undefined ? 'An excluded amount is unavailable for this reporting basis.' : `${ledgerNumber(gap)} tCO₂e is recorded on returned entries outside the total.`}
            {' '} {range ? `Sample range: ${ledgerNumber(range.lower)} to ${ledgerNumber(range.upper)} tCO₂e. The two sample overrides exceed the library default tolerance and lack evidence.` : 'A verified reporting range requires reviewed bounds.'} <a href={ledgerLink('records', { ...filters, status: 'Returned' })}>Review returned records</a>.
          </p>}
          {filters.comparison === 'target' ? <p className="metadata">No configured target in the demo workspace.</p> :
            !!rows.length && previousTotal === undefined && <p className="metadata">Comparison period unavailable for these filters.</p>}
          {missingMarket && <p className="metadata">Partial data · Some electricity records have no market-based result.</p>}
        </div> : selected.length ? <EmptyState heading="No gross figure yet"
          description="Resolve returned records or missing results for the selected reporting basis."
          action={{ href: ledgerLink('records', filters), label: 'Review activity records' }} /> :
          <EmptyInventory allRows={allRows} filters={filters} page={page} setupProgress={scenario === 'day-one' ? '0 of 19 sample facilities set up' : undefined} setupAction={{ href: '#sites', label: 'Manage facilities' }} />}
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
            <EmissionsChart key={JSON.stringify(filters)} title="Scope 1 by month" periodLabel="Month" columns series={monthlyScope1}
              referencePathway={samplePathway} />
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
type SeriesRow = { period: Period; value: number; biogenic?: number; provisional?: boolean };

// Illustrative gas shares. Each stack totals the selected month's Scope 1 figure.
const demoBiogenicShares = [10, 11, 9, 11, 12, 10, 13, 11, 9, 10, 11, 12];

function EmissionsChart({ title, series, periodLabel = 'Year', columns = false, note, referencePathway }: { title: string; series: SeriesRow[]; periodLabel?: string; columns?: boolean; note?: string; referencePathway?: number }) {
  const [pinned, setPinned] = useState<Period | null>(null);
  const [hovered, setHovered] = useState<Period | null>(null);
  const active = series.find(row => row.period === (hovered ?? pinned));
  const preview = referencePathway !== undefined;
  const intervals = preview ? 5 : 4;
  const peak = Math.max(1, referencePathway ?? 0, ...series.map(row => row.value));
  const step = 10 ** Math.floor(Math.log10(peak / intervals));
  const max = Math.ceil(peak / (step * intervals)) * step * intervals;
  const ticks = Array.from({ length: intervals + 1 }, (_, tick) => tick);

  return <figure className={columns ? "emissions-chart monthly-columns" : "emissions-chart"}>
    <figcaption>
      <span>{title} <span className="chart-unit">tCO₂e</span></span>
      {preview && <span className="reference-legend">
        <span className="chart-key"><i className="key-fossil" aria-hidden="true" />Fossil</span>
        <span className="chart-key"><i className="key-biogenic" aria-hidden="true" />Biogenic CH₄ / N₂O (demo split)</span>
        <span className="chart-key"><i className="key-pathway" aria-hidden="true" />Sample pathway</span>
      </span>}
    </figcaption>
    <div className="chart-plot-scroll">
    <div className={preview ? "plot reference-plot" : "plot"} style={{ '--period-count': Math.max(1, series.length), '--period-width': series.length > 12 ? '48px' : '26px' } as CSSProperties}>
      {preview && <span className="reference-pathway" aria-hidden="true" style={{ "--pathway-ratio": 1 - referencePathway / max } as CSSProperties} />}
      <div className="axis" aria-hidden="true">{ticks.map(tick =>
        <span key={tick} style={{ "--tick-position": `${tick / intervals * 100}%` } as CSSProperties}>{axisNumber(max * tick / intervals)}</span>
      )}</div>
      {series.map(({ period, value, biogenic, provisional }) => <div className="plot-row" key={period}>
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
              {biogenic !== undefined && <span className="reference-biogenic" style={{ "--biogenic-share": `${value ? biogenic / value * 100 : 0}%` } as CSSProperties} />}
            </span>
          </button>
        </div>
      </div>)}
    </div>
    </div>
    <p className="chart-value-readout metadata">{active ? `${active.period} · ${ledgerNumber(active.value)} tCO₂e${active.biogenic === undefined ? '' : ` · Fossil ${ledgerNumber(active.value - active.biogenic)} · Biogenic ${ledgerNumber(active.biogenic)}`}` : ''}</p>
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
  const scopeColors: Record<string, string> = { scope1: '#6a00ff', scope2: '#008c7a', scope3: '#e58a00' };
  const statusColors: Record<string, string> = { Approved: '#168345', 'Awaiting review': '#e58a00', Estimated: '#3678c8', Draft: '#81658c', Returned: '#c43d4b' };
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
    { id: 'comparison', label: previousLabel, color: '#b9a5d5', values: Array.from({ length: 12 }, (_, index) => sumTonnes(comparisonGroups.get(String(index + 1).padStart(2, '0')) ?? [], filters.basis)) },
    { id: 'current', label: `FY ${filters.year}`, color: '#6a00ff', values: Array.from({ length: 12 }, (_, index) => sumTonnes(chartGroups.get(String(index + 1).padStart(2, '0')) ?? [], filters.basis)) },
  ];
  const statusCounts = ['Approved', 'Awaiting review', 'Estimated', 'Draft', 'Returned'].map(status => ({ label: status, value: rows.filter(row => row.status === status).length, color: statusColors[status] })).filter(item => item.value > 0);
  const methodCounts = ['Activity-based', 'Spend-based'].map((method, index) => ({ label: method, value: rows.filter(row => row.method === method).length, color: index ? '#008c7a' : '#6a00ff' })).filter(item => item.value > 0);
  const approvedCount = rows.filter(row => row.status === 'Approved').length;
  const evidenceCount = rows.filter(row => row.evidence).length;
  const scopeComparison: ChartSeries[] = [
    { id: 'prior', label: previousLabel, color: '#b9a5d5', values: ledgerScopes.map(scope => sumTonnes(previousRows.filter(row => sourceFor(row).scope === scope), filters.basis)) },
    { id: 'current', label: `FY ${filters.year}`, color: '#6a00ff', values: ledgerScopes.map(scope => sumTonnes(rows.filter(row => sourceFor(row).scope === scope), filters.basis)) },
  ];
  const basisComparison: ChartSeries[] = [
    { id: 'location', label: 'Location-based', color: '#6a00ff', values: ledgerScopes.map(scope => sumTonnes(rows.filter(row => sourceFor(row).scope === scope), 'location')) },
    { id: 'market', label: 'Market-based', color: '#008c7a', values: ledgerScopes.map(scope => sumTonnes(rows.filter(row => sourceFor(row).scope === scope), 'market')) },
  ];

  if (!selected.length) return <EmptyInventory allRows={allRows} filters={filters} page="trends" />;
  if (!rows.length) return <EmptyState heading="No trend figures available" description="Review excluded records or broaden the reporting filters to see emissions analytics." action={{ href: ledgerLink('records', filters), label: 'Review activity records' }} />;

  return <div className="trends-analytics">
    <header className="trends-hero"><div><p className="eyebrow">MITIGATE · INVENTORY ANALYTICS</p><p>Explore emissions, compare reporting periods, and see where the inventory is concentrated.</p></div><div className="trends-hero-meta"><Status tone={closed ? 'success' : 'info'}>{closed ? 'Period closed' : 'Live period'}</Status><span>FY {filters.year} · {filters.basis === 'location' ? 'Location-based' : 'Market-based'}</span></div></header>
    <div className="trends-kpis"><article><span>Reportable emissions</span><strong>{ledgerNumber(currentTotal)} <small>tCO₂e</small></strong><em>{rows.length} included records</em></article><article><span>Change vs {previousLabel}</span><strong className={delta > 0 ? 'is-up' : 'is-down'}>{deltaPct === null ? '—' : `${delta > 0 ? '+' : ''}${deltaPct.toFixed(1)}%`}</strong><em>{previousRows.length ? `${delta > 0 ? '+' : ''}${ledgerNumber(delta)} tCO₂e` : 'No comparison records'}</em></article><article><span>Approved records</span><strong>{rows.length ? Math.round(approvedCount / rows.length * 100) : 0}%</strong><em>{approvedCount} of {rows.length} records</em></article><article><span>Evidence attached</span><strong>{rows.length ? Math.round(evidenceCount / rows.length * 100) : 0}%</strong><em>{rows.length - evidenceCount} records need evidence</em></article></div>
    <div className="trends-chart-grid">
      <section className="trends-card trends-card--wide"><div className="trends-card-heading"><div><h3>Monthly emissions by scope</h3><p>Included activity records grouped by month.</p></div><Status tone="info">tCO₂e</Status></div><ConnectedStackedArea labels={monthLabels} series={monthlySeries} /></section>
      <section className="trends-card"><div className="trends-card-heading"><div><h3>Emissions mix</h3><p>Share of reportable emissions by scope.</p></div></div><SegmentedDonut data={scopeCurrent.map(item => ({ label: item.label, value: item.value, color: scopeColors[item.id] }))} totalLabel="tCO₂e" unit="tCO₂e" /></section>
      <section className="trends-card trends-card--wide"><div className="trends-card-heading"><div><h3>Period comparison</h3><p>Monthly emissions for FY {filters.year} and {previousLabel}.</p></div><Status tone={previousRows.length ? 'success' : 'warning'}>{previousRows.length ? 'Comparable records found' : 'No prior records'}</Status></div><StripedBarChart labels={monthLabels} series={comparisonSeries} height={210} /></section>
      <section className="trends-card"><div className="trends-card-heading"><div><h3>Record workflow</h3><p>Record counts by review status.</p></div></div><SegmentedDonut data={statusCounts} totalLabel="records" unit="records" /></section>
      <section className="trends-card"><div className="trends-card-heading"><div><h3>Calculation method</h3><p>How activity records were estimated.</p></div></div><SegmentedDonut data={methodCounts} totalLabel="records" unit="records" /></section>
      <section className="trends-card trends-card--wide"><div className="trends-card-heading"><div><h3>Scope comparison</h3><p>Current and comparison period totals by scope.</p></div><Status tone="info">{filters.comparison === 'baseline' ? `Baseline · ${filters.baselineYear}` : 'Prior period'}</Status></div><StripedBarChart labels={ledgerScopes.map(scopeName)} series={scopeComparison} height={190} /></section>
      <section className="trends-card"><div className="trends-card-heading"><div><h3>Largest sources</h3><p>Ranked by included emissions.</p></div></div><div className="trends-ranking">{sourceCurrent.slice(0, 6).map(item => <div key={item.id}><span>{item.label}</span><strong>{ledgerNumber(item.value)} <small>tCO₂e</small></strong><i><b style={{ width: `${Math.max(2, item.value / Math.max(currentTotal, 1) * 100)}%` }} /></i></div>)}</div></section>
      <section className="trends-card"><div className="trends-card-heading"><div><h3>Facility contribution</h3><p>Share of current reportable emissions.</p></div></div><div className="trends-ranking">{siteCurrent.slice(0, 6).map(item => <div key={item.id}><span>{item.label}</span><strong>{ledgerNumber(item.value)} <small>tCO₂e</small></strong><i><b style={{ width: `${Math.max(2, item.value / Math.max(currentTotal, 1) * 100)}%` }} /></i></div>)}</div></section>
      <section className="trends-card trends-card--full"><div className="trends-card-heading"><div><h3>Period change by scope</h3><p>Record-based contribution to the difference between periods.</p></div><Status tone="info">Descriptive comparison</Status></div><div className="table-scroll"><table><thead><tr><th>Scope</th><th className="numeric">{previousLabel} · tCO₂e</th><th className="numeric">FY {filters.year} · tCO₂e</th><th className="numeric">Change · tCO₂e</th><th className="numeric">Change</th></tr></thead><tbody>{ledgerScopes.map(scope => { const before = sumTonnes(previousRows.filter(row => sourceFor(row).scope === scope), filters.basis); const now = sumTonnes(rows.filter(row => sourceFor(row).scope === scope), filters.basis); const change = now - before; return <tr key={scope}><th>{scopeName(scope)}</th><td className="numeric">{ledgerNumber(before)}</td><td className="numeric">{ledgerNumber(now)}</td><td className="numeric">{change > 0 ? '+' : ''}{ledgerNumber(change)}</td><td className="numeric">{before ? `${change > 0 ? '+' : ''}${((change / before) * 100).toFixed(1)}%` : '—'}</td></tr>; })}</tbody></table></div><div className="trends-footer"><span>Filters and inventory basis follow the reporting controls above. {stale ? 'Latest calculation is stale.' : scenario !== 'standard' ? 'Sample fixture coverage is partial.' : ''}</span><Button variant="secondary" onClick={() => downloadLedger(rows, filters)}>Export chart records</Button></div><LedgerCompleteness rows={selected} included={rows} filters={filters} closed={closed} stale={stale} fixtureCoverage={scenario !== 'standard'} /></section>
      <section className="trends-card trends-card--full"><div className="trends-card-heading"><div><h3>Location- vs market-based emissions</h3><p>Compare the two accounting bases across scopes for the same included records.</p></div><Status tone="info">Same record set</Status></div><StripedBarChart labels={ledgerScopes.map(scopeName)} series={basisComparison} height={190} /></section>
    </div>
  </div>;
}
