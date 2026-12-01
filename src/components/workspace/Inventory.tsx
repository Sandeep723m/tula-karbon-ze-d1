import { useRef, useState, type CSSProperties } from 'react';
import { useInView } from 'motion/react';
import { comparisonFilters, downloadLedger, filterLedger, ledgerLink, ledgerNumber, ledgerScopes, ledgerSites, ledgerSources, scopeName, sourceFor, sumTonnes, tonnesFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import { projectEmissions } from '../../data/intelligenceData';
import type { YearEmissionsData } from '../../types';
import { ActionLink, Button, InputField, SelectField } from './Controls';
import { EmissionTimeline } from './EmissionTimeline';
import { EmissionsBento } from './EmissionsBento';
import { ReportingFilterDialog } from './ReportingFilters';
import type { DashboardPage } from './navigation';

const axisNumber = new Intl.NumberFormat('en', { notation: 'compact' }).format;

const signedPercent = new Intl.NumberFormat('en', {
  style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero',
}).format;

export function Overview({ page, data, rows, allRows, filters, onFilterChange }: {
  page: DashboardPage; data: YearEmissionsData; rows: DemoRecord[]; allRows: DemoRecord[];
  filters: LedgerFilters; onFilterChange: (filters: LedgerFilters) => void;
}) {
  const charts = useRef<HTMLDivElement>(null);
  const chartsInView = useInView(charts, { once: true, amount: 'some' });
  const comparison = comparisonFilters(filters);
  const previousRows = comparison ? filterLedger(allRows, comparison) : [];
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
  const highlightMonths = [...new Set(rows.map(row => row.date.slice(0, 7)))].sort().map(month => rows.filter(row => row.date.startsWith(month)));
  const monthlyScope1 = data.monthly.map((month, index) => ({
    period: month.month, value: month.scope1,
    biogenic: Math.round(month.scope1 * (demoBiogenicShares[index % demoBiogenicShares.length] ?? 10) / 100),
  }));
  const samplePathway = Math.round(monthlyScope1.reduce((sum, row) => sum + row.value, 0) * .94 / Math.max(1, monthlyScope1.length));
  const missingMarket = filters.basis === 'market' && rows.some(row => sourceFor(row).scope === 'scope2' && tonnesFor(row, 'market') === undefined);

  return <>
    <section className="inventory-hero" aria-labelledby="gross-label">
      <div className="hero-layout">
        <div>
          <div className="dashboard-hero-caption">
            <h2 id="gross-label" className="hero-label">Gross emissions</h2>
            <span className="dashboard-period">
              {filters.from && filters.to ? `${filters.from} to ${filters.to}` : `FY ${filters.year}`}
            </span>
          </div>
          <div className="hero-reading"><p className="hero-value">{rows.length ? ledgerNumber(data.totalEmissions) : '—'}</p>
            <div className="hero-context"><span className="hero-unit">tCO₂e</span>
              {previousTotal !== undefined && previousTotal !== 0 && rows.length > 0 &&
                <p className="year-comparison"><strong>{signedPercent((data.totalEmissions - previousTotal) / previousTotal)}</strong> vs {comparison?.year}</p>}
            </div>
          </div>
          <p className="metadata">{filters.scope ? scopeName(filters.scope as typeof ledgerScopes[number]) : 'Scope 1–3'} · {filters.basis === 'market' ? 'Market-based' : 'Location-based'} Scope 2</p>
          {filters.comparison === 'target' ? <p className="metadata">No configured target in the demo workspace.</p> :
            !!rows.length && previousTotal === undefined && <p className="metadata">Comparison period unavailable for these filters.</p>}
          {missingMarket && <p className="metadata">Partial data · Some electricity records have no market-based result.</p>}
        </div>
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
              current={value(rows)} previous={previousRows.length ? value(previousRows) : undefined}
              monthly={highlightMonths.map(value)} />)}
          </dl>
        </div>
      </section>
      <EmissionsBento data={data} filters={filters} brightCharts={page === 'overview'} key={JSON.stringify(filters)} />
      <div ref={charts} className="overview-chart-grid" data-in-view={chartsInView}>
        <section className="workspace-section overview-analysis analytics-panel-shell">
          <div className="analytics-panel">
            <EmissionsChart key={JSON.stringify(filters)} title="Scope 1 by month" periodLabel="Month" columns series={monthlyScope1}
              referencePathway={samplePathway} />
          </div>
        </section>
        <EmissionTimeline data={data} key={JSON.stringify(filters)} />
      </div>
    </> : <section className="reporting-empty"><h2>No matching records</h2><p>Change or clear the filters to view demo emissions.</p></section>}
  </>;
}

function HighlightMetric({ label, unit, current, previous, monthly }: { label: string; unit: string; current?: number; previous?: number; monthly: (number | undefined)[] }) {
  const valid = monthly.every(value => value !== undefined);
  const values = monthly.map(value => value ?? 0);
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const points = values.map((value, index) => ({
    x: 2 + index * 52 / Math.max(1, values.length - 1),
    y: range ? 31 - (value - min) / range * 24 : 20,
  }));
  const curve = points.map((point, index) => {
    const previous = points[index - 1];
    if (!previous) return `M ${point.x} ${point.y}`;
    const middle = (previous.x + point.x) / 2;
    return `C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }).join(' ');
  const delta = current !== undefined && previous !== undefined ? Math.round((current - previous) * 1000) / 1000 : undefined;
  return <div className="highlight-metric">
    <dt>{label}</dt>
    <dd>
      <div className="highlight-reading">
        <strong className="highlight-value">{current === undefined ? 'Unavailable' : ledgerNumber(current)}</strong>
        <span className="highlight-unit">{unit}{unit === 'tCO₂' && ' · Outside gross emissions'}</span>
      </div>
      {((valid && points.length > 1) || delta !== undefined) && <div className="reporting-highlight-comparison">
        {valid && points.length > 1 && <svg viewBox="0 0 56 36" width="56" height="36" aria-hidden="true"><path className="highlight-line" pathLength="1" d={curve} /></svg>}
        {delta !== undefined && <span className="metadata"><span className="highlight-delta">{delta > 0 ? '+' : ''}{ledgerNumber(delta)}</span> vs comparison</span>}
      </div>}
    </dd>
  </div>;
}

type Period = string | number;
type SeriesRow = { period: Period; value: number; biogenic?: number };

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
      {series.map(({ period, value, biogenic }) => <div className="plot-row" key={period}>
        <span aria-hidden="true">{period}</span>
        <div className="plot-track">
          <button type="button" className="plot-mark" aria-label={`${period}: ${ledgerNumber(value)} tonnes CO₂ equivalent`}
            aria-pressed={pinned === period}
            onFocus={() => setHovered(period)} onBlur={() => setHovered(null)}
            onPointerEnter={() => setHovered(period)} onPointerLeave={() => setHovered(null)}
            onClick={() => setPinned(pinned === period ? null : period)}
            onKeyDown={event => {
              if (event.key === 'Escape') { setPinned(null); setHovered(null); }
            }}>
            <span className="plot-bar" style={{ "--bar-size": `${value / max * 100}%` } as CSSProperties}>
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

export function Trends({ data, rows, allRows, filters }: { data: YearEmissionsData; rows: DemoRecord[]; allRows: DemoRecord[]; filters: LedgerFilters }) {
  const [rate, setRate] = useState('');
  const [grouping, setGrouping] = useState<'scope' | 'site' | 'source'>('scope');
  const [resolution, setResolution] = useState<'annual' | 'monthly' | 'quarterly'>('monthly');
  const periodGroups = new Map<string, DemoRecord[]>();
  for (const row of rows) {
    const year = row.date.slice(0, 4);
    const month = row.date.slice(5, 7);
    const period = resolution === 'annual' ? year : resolution === 'quarterly' ? `${year} Q${Math.ceil(Number(month) / 3)}` : `${year}-${month}`;
    const group = periodGroups.get(period);
    if (group) group.push(row); else periodGroups.set(period, [row]);
  }
  const series = [...periodGroups].sort(([a], [b]) => a.localeCompare(b)).map(([period, group]) => ({ period, value: sumTonnes(group, filters.basis) }));
  const comparison = comparisonFilters(filters);
  const previous = comparison ? filterLedger(allRows, comparison) : [];
  const contributionGroups = grouping === 'site' ? ledgerSites : grouping === 'source' ? ledgerSources :
    ledgerScopes.map(id => ({ id, name: scopeName(id) }));
  const contributions = contributionGroups.map(({ id, name }) => {
    const matches = (row: DemoRecord) => grouping === 'scope' ? sourceFor(row).scope === id : row[grouping] === id;
    const prior = sumTonnes(previous.filter(matches), filters.basis);
    const current = sumTonnes(rows.filter(matches), filters.basis);
    return { id, name, prior, current, delta: Math.round((current - prior) * 1000) / 1000 };
  }).filter(item => item.prior || item.current).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const annualContext = !filters.from || filters.from === `${filters.year}-01-01` && filters.to === `${filters.year}-12-31`;
  const numericRate = Number(rate);
  const validRate = rate !== '' && Number.isFinite(numericRate) && numericRate >= 0 && numericRate <= 100;
  const pathway = Array.from({ length: 6 }, (_, i) => ({
    period: data.year + i, value: projectEmissions(data.totalEmissions, numericRate, data.year, data.year + i),
  }));

  return <>
    <section className="workspace-section">
      <h2>Inventory trend</h2>
      <p className="headline-value">{rows.length ? ledgerNumber(data.totalEmissions) : '—'} <span>tCO₂e</span></p>
      {!rows.length ? <p>No records match the reporting filters.</p> : <>
        <SelectField label="Chart grain" aria-label="Chart grain" value={resolution}
          onChange={event => setResolution(event.target.value as typeof resolution)}>
          <option value="annual">Annual</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option>
        </SelectField>
        <EmissionsChart key={`${resolution}-${JSON.stringify(filters)}`} title="Filtered inventory" periodLabel="Period" series={series} />
        <Button variant="secondary" onClick={() => downloadLedger(rows, filters)}>Export filtered records</Button>
      </>}
    </section>
    {previous.length > 0 && rows.length > 0 && <section className="workspace-section">
      <h2>Contributors to change</h2>
      <p>Compared with {comparison?.from ? `${comparison.from} to ${comparison.to}` : `FY ${comparison?.year}`}. Causes require record-level evidence.</p>
      <SelectField label="Group change by" value={grouping} onChange={event => setGrouping(event.target.value as typeof grouping)}>
        <option value="scope">Scope</option><option value="site">Facility</option><option value="source">Emission source</option>
      </SelectField>
      <div className="table-scroll"><table>
        <thead><tr><th scope="col">Contributor</th><th scope="col" className="numeric">Comparison tCO₂e</th><th scope="col" className="numeric">Current tCO₂e</th><th scope="col" className="numeric">Change tCO₂e</th></tr></thead>
        <tbody>{contributions.map(({ id, name, prior, current, delta }) => <tr key={id}>
            <th scope="row"><a href={ledgerLink('records', { ...filters, [grouping]: id })}>{name}</a></th>
            <td className="numeric">{ledgerNumber(prior)}</td><td className="numeric">{ledgerNumber(current)}</td>
            <td className="numeric">{delta > 0 ? '+' : ''}{ledgerNumber(delta)}</td></tr>)}
        </tbody>
      </table></div>
    </section>}
    <section className="workspace-section">
      <h2>Reduction pathway</h2>
      <p>The inventory above is demo data. An approved target is unavailable. The chart below is an illustrative scenario based on the selected inventory total.</p>
      {!annualContext && <p className="metadata">Select a full reporting year to run an annual scenario.</p>}
      <InputField label="Annual reduction (%)" disabled={!annualContext} type="number" min="0" max="100" step="any"
        value={rate} onChange={event => setRate(event.target.value)}
        state={rate === '' ? undefined : validRate ? 'valid' : 'invalid'}
        message={rate !== '' && !validRate ? 'Enter a number between 0 and 100.' : undefined} />
      {annualContext && validRate && !!rows.length && <EmissionsChart key={data.year} title="Illustrative pathway by year" series={pathway} />}
    </section>
  </>;
}
