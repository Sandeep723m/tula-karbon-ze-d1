import { useId, useState, type CSSProperties } from 'react';
import { EMISSIONS_DATA } from '../../data/emissionsData';
import { ORG_HIERARCHY, projectEmissions } from '../../data/intelligenceData';
import type { YearEmissionsData } from '../../types';
import { ActionLink, InputField, SelectField } from './Controls';
import { AnalyticsSection } from './ProductMotion';
import { EmissionTimeline } from './EmissionTimeline';
import { EmissionsBento } from './EmissionsBento';

export const years = Object.keys(EMISSIONS_DATA).map(Number).sort((a, b) => a - b);
export const tonnes = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format;
const axisNumber = new Intl.NumberFormat('en', { notation: 'compact' }).format;

const signedPercent = new Intl.NumberFormat('en', {
  style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero',
}).format;

function YearComparison({ current, previous, year }: { current: number; previous?: number; year: number }) {
  if (previous === undefined || previous === 0) return null;
  return <p className="year-comparison">
    <strong>{signedPercent((current - previous) / previous)}</strong> vs {year - 1}
  </p>;
}

export function YearPicker({ year, onChange }: { year: number; onChange: (year: number) => void }) {
  return <SelectField label="Reporting year" value={year} onChange={event => onChange(Number(event.target.value))}>
      {years.map(option => <option key={option}>{option}</option>)}
  </SelectField>;
}

export function Overview({ data, setYear }: { data: YearEmissionsData; setYear: (year: number) => void }) {
  const gross = data.scopes.scope1.value + data.scopes.scope2.value;
  const previous = EMISSIONS_DATA[data.year - 1];
  const scope1 = years.map(year => EMISSIONS_DATA[year].scopes.scope1.value);
  const location = years.map(year => EMISSIONS_DATA[year].scopes.scope2.value);
  const metrics = [
    { label: 'Scope 1 · Direct', values: scope1, unit: 'tCO₂e', sample: false },
    { label: 'Scope 2 · Location', values: location, unit: 'tCO₂e', sample: false },
    { label: 'Scope 2 · Market', values: [1094.6, 920.7, 731.9, 640.2], unit: 'tCO₂e', sample: true },
    { label: 'Biogenic CO₂ · Memo', values: [365.8, 398.2, 411.9, 421.6], unit: 'tCO₂', sample: true },
  ];
  const yearIndex = years.indexOf(data.year);

  return <>
    <section className="inventory-hero" aria-labelledby="gross-label">
      <div className="hero-layout">
        <div>
          <h2 id="gross-label" className="hero-label">Gross emissions</h2>
          <div className="hero-reading">
            <p className="hero-value">{tonnes(gross)}</p>
            <div className="hero-context">
              <span className="hero-unit">tCO₂e</span>
              <YearComparison current={gross} previous={previous && previous.scopes.scope1.value + previous.scopes.scope2.value} year={data.year} />
            </div>
          </div>
          <p className="metadata">Entire organisation · {data.year} · Scope 1 + Scope 2 location-based</p>
        </div>
        <div className="overview-controls">
          <YearPicker year={data.year} onChange={setYear} />
          <ActionLink variant="primary" href="#records">View activity records</ActionLink>
        </div>
      </div>
      <section className="annual-highlights" aria-labelledby="annual-highlights-title">
        <div className="highlights-panel">
          <h2 id="annual-highlights-title">Annual carbon emissions highlights <span>{data.year}</span></h2>
          <dl className="highlights-grid">
            {metrics.map(metric => <HighlightMetric key={metric.label} {...metric} yearIndex={yearIndex} />)}
          </dl>
        </div>
      </section>
    </section>
    <EmissionsBento data={data} />
    <section className="workspace-section overview-analysis">
      <EmissionsChart title="Scope 1 by month" periodLabel="Month" columns series={referenceMonthly}
        referencePathway={160}
        note="Illustrative UI test data based on the supplied reference." />
    </section>
    <EmissionTimeline data={data} />
    <AnalyticsSection className="workspace-section overview-assurance">
      <div>
        <h2>Inventory provenance</h2>
        <p>Bundled sample inventory. Applied factors, calorific values, carbon origin and GWP set are unavailable.</p>
      </div>
      <ActionLink href="#trends">View trends &amp; pathway</ActionLink>
    </AnalyticsSection>
  </>;
}

function HighlightMetric({ label, values, unit, sample, yearIndex }: {
  label: string; values: number[]; unit: string; sample: boolean; yearIndex: number;
}) {
  const gradient = useId();
  const history = values.slice(0, yearIndex + 1);
  // Use the first two years for a visible trend when the earliest year is selected.
  const trend = history.length > 1 ? history : values.slice(0, 2);
  const min = Math.min(...trend);
  const range = Math.max(...trend) - min || 1;
  const points = trend.map((value, index) => ({
    x: 2 + index * 52 / (trend.length - 1),
    y: 31 - (value - min) / range * 24,
  }));
  const first = points[0];
  const last = points[points.length - 1];
  const curve = points.slice(1).reduce((path, point, index) => {
    const previous = points[index];
    const mid = (previous.x + point.x) / 2;
    return `${path} C ${mid} ${previous.y}, ${mid} ${point.y}, ${point.x} ${point.y}`;
  }, `M ${first.x} ${first.y}`);
  const [pinned, setPinned] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const delta = yearIndex > 0 ? values[yearIndex] - values[yearIndex - 1] : null;
  const tone = delta === null || delta === 0 ? 'neutral' : delta > 0 ? 'up' : 'down';
  return <div className="highlight-metric">
    <dt>{label}</dt>
    <dd>
      <div className="highlight-value">{tonnes(values[yearIndex])}</div>
      <div className="highlight-unit">{unit}{sample && ' · UI sample'}</div>
      <button type="button" className="highlight-trend" data-tone={tone}
        aria-label={`${label}, ${years[yearIndex]}: ${tonnes(values[yearIndex])} ${unit}${sample ? ', UI sample' : ''}${delta === null ? '' : `, change ${delta > 0 ? '+' : ''}${tonnes(delta)} from prior year`}`}
        aria-pressed={pinned}
        data-dismissed={dismissed}
        onPointerEnter={() => setDismissed(false)}
        onFocus={() => setDismissed(false)}
        onClick={() => { setDismissed(pinned); setPinned(!pinned); }}
        onKeyDown={event => {
          if (event.key === 'Escape') { setPinned(false); setDismissed(true); }
        }}>
        <span>{delta === null ? 'Trend' : `${tonnes(Math.abs(delta))} ${delta > 0 ? '↑' : delta < 0 ? '↓' : '—'}`}</span>
        <svg key={yearIndex} viewBox="0 0 56 38" aria-hidden="true">
          <defs><linearGradient id={gradient} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".22" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          <path className="highlight-area" d={`${curve} L ${last.x} 38 H ${first.x} Z`} fill={`url(#${gradient})`} />
          <path className="highlight-line" d={curve} pathLength="1" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle className="highlight-point" cx={last.x} cy={last.y} r="2" fill="currentColor" />
        </svg>
        <span className="highlight-badge" aria-hidden="true">
          {years[yearIndex]} <strong>{tonnes(values[yearIndex])} {unit}</strong>{sample && ' · UI sample'}
        </span>
      </button>
    </dd>
  </div>;
}

type Period = string | number;
type SeriesRow = { period: Period; value: number; biogenic?: number };

// Approximate the supplied visual heights for the UI preview.
const referenceMonthly: SeriesRow[] = [
  ['Apr', 142, 18], ['May', 152, 20], ['Jun', 149, 18], ['Jul', 129, 16],
  ['Aug', 125, 15], ['Sep', 137, 17], ['Oct', 148, 18], ['Nov', 142, 18],
  ['Dec', 133, 17], ['Jan', 145, 18], ['Feb', 140, 17], ['Mar', 24, 4],
].map(([period, fossil, biogenic]) => ({
  period: String(period), value: Number(fossil) + Number(biogenic), biogenic: Number(biogenic),
}));

function EmissionsChart({ title, series, periodLabel = 'Year', columns = false, note, referencePathway }: { title: string; series: SeriesRow[]; periodLabel?: string; columns?: boolean; note?: string; referencePathway?: number }) {
  const [pinned, setPinned] = useState<Period | null>(null);
  const [dismissed, setDismissed] = useState<Period | null>(null);
  const peak = Math.max(1, ...series.map(row => row.value));
  const step = 10 ** Math.floor(Math.log10(peak / 4));
  const max = referencePathway === undefined ? Math.ceil(peak / (step * 4)) * step * 4 : 200;
  const ticks = referencePathway === undefined ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5];
  const intervals = ticks.length - 1;
  const preview = referencePathway !== undefined;

  return <figure className={columns ? "emissions-chart monthly-columns" : "emissions-chart"}>
    <figcaption>
      <span>{title} <span className="chart-unit">tCO₂e</span></span>
      {preview && <span className="reference-legend">
        <span className="chart-key"><i className="key-fossil" aria-hidden="true" />Fossil</span>
        <span className="chart-key"><i className="key-biogenic" aria-hidden="true" />Biogenic CH₄ / N₂O</span>
        <span className="chart-key"><i className="key-pathway" aria-hidden="true" />Reduction pathway</span>
      </span>}
    </figcaption>
    <div className={preview ? "plot reference-plot" : "plot"}>
      {preview && <span className="reference-pathway" aria-hidden="true" style={{ "--pathway-ratio": 1 - referencePathway / max } as CSSProperties} />}
      <div className="axis" aria-hidden="true">{ticks.map(tick =>
        <span key={tick} style={{ "--tick-position": `${tick / intervals * 100}%` } as CSSProperties}>{axisNumber(max * tick / intervals)}</span>
      )}</div>
      {series.map(({ period, value, biogenic }) => <div className="plot-row" key={period}>
        <span aria-hidden="true">{period}</span>
        <div className="plot-track">
          <button type="button" className="plot-mark" aria-label={`${period}: ${tonnes(value)} tonnes CO₂ equivalent`}
            aria-pressed={pinned === period}
            data-dismissed={dismissed === period}
            onFocus={() => setDismissed(null)}
            onPointerEnter={() => setDismissed(null)}
            onClick={() => {
              setDismissed(null);
              setPinned(pinned === period ? null : period);
            }}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                setPinned(null);
                setDismissed(period);
              }
            }}>
            <span className="plot-bar" style={{ "--bar-size": `${value / max * 100}%` } as CSSProperties}>
              {biogenic !== undefined && <span className="reference-biogenic" style={{ "--biogenic-share": `${biogenic / value * 100}%` } as CSSProperties} />}
            </span>
            <span className="plot-tooltip" aria-hidden="true">{period} · {tonnes(value)} tCO₂e</span>
          </button>
        </div>
      </div>)}
    </div>
    {note && <p className="chart-note">{note}</p>}
    <details>
      <summary>Chart data</summary>
      <div className="table-scroll" role="region" aria-label={`${title} data`} tabIndex={0}>
      <table>
        <caption className="visually-hidden">{title}</caption>
        <thead><tr><th scope="col">{periodLabel}</th><th scope="col" className="numeric">tCO₂e</th>{preview && <><th scope="col" className="numeric">Fossil</th><th scope="col" className="numeric">Biogenic</th><th scope="col" className="numeric">Pathway</th></>}</tr></thead>
        <tbody>{series.map(({ period, value, biogenic }) => <tr key={period}>
          <th scope="row">{period}</th><td className="numeric">{tonnes(value)}</td>
          {biogenic !== undefined && <><td className="numeric">{tonnes(value - biogenic)}</td><td className="numeric">{tonnes(biogenic)}</td><td className="numeric">{referencePathway}</td></>}
        </tr>)}</tbody>
      </table>
      </div>
    </details>
  </figure>;
}

export function Trends({ data, setYear }: { data: YearEmissionsData; setYear: (year: number) => void }) {
  const [rate, setRate] = useState('');
  const [resolution, setResolution] = useState<'annual' | 'monthly' | 'quarterly'>('annual');
  const [scope, setScope] = useState<'all' | 'scope1' | 'scope2' | 'scope3'>('all');
  const annual = years.map(period => {
    const inventory = EMISSIONS_DATA[period];
    return { period, value: scope === 'all' ? inventory.totalEmissions : inventory.scopes[scope].value };
  });
  const monthly = data.monthly.map(month => ({ period: month.month, value: scope === 'all' ? month.total : month[scope] }));
  const quarterly = Array.from({ length: Math.ceil(monthly.length / 3) }, (_, index) => ({
    period: `Q${index + 1}`,
    value: monthly.slice(index * 3, index * 3 + 3).reduce((sum, month) => sum + month.value, 0),
  }));
  const series = { annual, monthly, quarterly }[resolution];
  const scopeLabel = { all: 'Gross emissions', scope1: 'Scope 1', scope2: 'Scope 2 location-based', scope3: 'Scope 3' }[scope];
  const periodLabel = { annual: 'Year', monthly: 'Month', quarterly: 'Quarter' }[resolution];
  const numericRate = Number(rate);
  const validRate = rate !== '' && Number.isFinite(numericRate) && numericRate >= 0 && numericRate <= 100;
  const pathway = Array.from({ length: 6 }, (_, i) => ({
    period: data.year + i,
    value: projectEmissions(data.totalEmissions, numericRate, data.year, data.year + i),
  }));

  return <>
    <section className="workspace-section">
      <h2>Annual gross emissions</h2>
      <p className="headline-value">{tonnes(data.totalEmissions)} <span>tCO₂e</span></p>
      <YearComparison current={data.totalEmissions} previous={EMISSIONS_DATA[data.year - 1]?.totalEmissions} year={data.year} />
      <p className="metadata">{data.year} · Entire organisation · Scope 2 location-based · Annual sample inventory</p>
      <div className="analytics-controls">
        <YearPicker year={data.year} onChange={setYear} />
        <SelectField label="Chart scope" value={scope} onChange={event => setScope(event.target.value as typeof scope)}>
            <option value="all">All scopes</option>
            <option value="scope1">Scope 1</option>
            <option value="scope2">Scope 2 location-based</option>
            <option value="scope3">Scope 3</option>
        </SelectField>
        <SelectField label="Chart period" value={resolution} onChange={event => setResolution(event.target.value as typeof resolution)}>
            <option value="annual">Annual</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
        </SelectField>
      </div>
      <EmissionsChart key={`${scope}-${resolution}`} title={`${scopeLabel} by ${periodLabel.toLowerCase()}`}
        periodLabel={periodLabel} series={series} columns={resolution === 'monthly'}
        note={resolution === 'annual' ? undefined : `${data.year} sample. Period values come from monthly fixtures and may differ from the annual inventory.`} />
    </section>
    <section className="workspace-section">
      <h2>Reduction pathway</h2>
      <p>Illustrative five-year scenario using the selected annual sample total and a constant reduction rate.</p>
      <InputField label="Annual reduction (%)" type="number" min="0" max="100" step="any"
        value={rate} onChange={event => setRate(event.target.value)}
        state={rate === '' ? undefined : validRate ? 'valid' : 'invalid'}
        message={rate !== '' && !validRate ? 'Enter a number between 0 and 100.' : 'Enter a rate from 0% to 100% to show a scenario.'} />
      {validRate && <EmissionsChart key={data.year} title="Illustrative pathway by year" series={pathway} />}
    </section>
    <section className="workspace-section">
      <h2>Scope 2 and renewable energy</h2>
      <dl className="scope-breakdown scope-detail">
        <div><dt>Location-based</dt><dd>{tonnes(data.scopes.scope2.value)} <span>tCO₂e</span></dd></div>
        <div><dt>Market-based</dt><dd><span className="missing">Unavailable</span></dd></div>
        <div><dt>Renewable energy evidence</dt><dd><span className="missing">Unavailable</span></dd></div>
      </dl>
    </section>
    <section className="workspace-section">
      <h2>Organisation detail</h2>
      <p>Facility figures are available for the listed sample sites. Organisation rollups require an inventory connection.</p>
      <EmitterTable data={data} kind="sites" />
    </section>
    <section className="workspace-section">
      <h2>Emission sources</h2>
      <EmitterTable data={data} kind="sources" />
    </section>
  </>;
}

export function EmitterTable({ data, kind }: { data: YearEmissionsData; kind: 'sites' | 'sources' }) {
  const rows = kind === 'sites' ? data.topFacilities : data.topSources;

  return <div className="table-scroll" role="region" aria-label="Sample emissions figures" tabIndex={0}>
    <table>
      <caption>Ranked sample {kind === 'sites' ? 'sites' : 'sources'} · {data.year}</caption>
      <thead><tr><th scope="col">Name</th><th scope="col">Primary scope</th><th scope="col" className="numeric">tCO₂e</th></tr></thead>
      <tbody>{[...rows].sort((a, b) => b.emissions - a.emissions).map(row => <tr key={row.id}>
        <th scope="row">{row.name}{row.location && <span className="metadata table-note">{row.location}</span>}</th>
        <td>{row.primaryScope}</td><td className="numeric">{tonnes(row.emissions)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

export function Organisation() {
  return <section className="workspace-section">
    <h2>Sample organisation structure</h2>
    <p className="headline-value">{ORG_HIERARCHY.length} <span>listed units</span></p>
    <div className="table-scroll" role="region" aria-label="Sample organisation structure" tabIndex={0}>
      <table>
        <thead><tr><th scope="col">Organisation unit</th><th scope="col">Parent unit</th></tr></thead>
        <tbody>{ORG_HIERARCHY.map(node => <tr key={node.id}>
          <th scope="row">{node.name}</th>
          <td>{ORG_HIERARCHY.find(parent => parent.id === node.parentId)?.name ?? '—'}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}
