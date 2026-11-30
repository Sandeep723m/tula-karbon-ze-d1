import { useId, useRef, useState, type CSSProperties } from 'react';
import { useInView } from 'motion/react';
import type { YearEmissionsData } from '../../types';
import { ActionLink, SelectField } from './Controls';
import { ReductionPortfolioCard } from './ReductionPortfolioCard';

const scopeKeys = ['scope1', 'scope2', 'scope3'] as const;
type ScopeKey = typeof scopeKeys[number];
const number = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format;
const scopeLabel = (key: ScopeKey) => `Scope ${key.slice(-1)}`;

export function EmissionsBento({ data }: { data: YearEmissionsData }) {
  const areaGradient = useId();
  const [scope, setScope] = useState<'all' | ScopeKey>('all');
  const scopes = scopeKeys.map(key => ({ key, amount: data.scopes[key].value }));
  const total = scopes.reduce((sum, item) => sum + item.amount, 0);
  const first = total ? scopes[0].amount / total * 100 : 0;
  const second = total ? first + scopes[1].amount / total * 100 : 0;
  const series = data.monthly.map(month => ({ month: month.month, amount: scope === 'all' ? month.total : month[scope] }));
  const highest = Math.max(1, ...series.map(item => item.amount));
  const lowest = Math.min(highest, ...series.map(item => item.amount));
  const spread = Math.max(highest - lowest, highest * 0.12);
  const step = 10 ** Math.floor(Math.log10(spread / 4));
  const floor = Math.max(0, Math.floor((lowest - spread * 0.14) / step) * step);
  const ceiling = Math.ceil((highest + spread * 0.14) / step) * step;
  const ticks = [ceiling, (ceiling + floor) / 2, floor];
  const points = series.map(({ amount }, index) => ({
    x: 3 + index * 394 / Math.max(1, series.length - 1),
    y: 91 - (amount - floor) / (ceiling - floor) * 78,
  }));
  const peakIndex = series.findIndex(item => item.amount === highest);
  const line = points.map((point, index) => {
    const previous = points[index - 1];
    if (!previous) return `M ${point.x} ${point.y}`;
    const mid = (previous.x + point.x) / 2;
    return `C ${mid} ${previous.y}, ${mid} ${point.y}, ${point.x} ${point.y}`;
  }).join(' ');
  const sources = [...data.topSources].sort((a, b) => b.emissions - a.emissions).slice(0, 3);

  return <section className="workspace-section workspace-bento" aria-labelledby="bento-title">
    <div className="bento-heading"><h2 id="bento-title">Emissions at a glance</h2><span className="metadata">{data.year} · Sample inventory</span></div>
    <div className="bento-grid">
      <article className="bento-card bento-breakdown">
        <h3>Emissions by scope</h3>
        <div className="bento-donut" style={{ '--first': `${first}%`, '--second': `${second}%` } as CSSProperties}>
          <span><strong>{number(total)}</strong><small>tCO₂e</small></span>
        </div>
        <ul className="bento-scope-list">
          {scopes.map(({ key, amount }) => <li key={key}>
            <button type="button" aria-pressed={scope === key} data-scope={key} onClick={() => setScope(scope === key ? 'all' : key)}>
              <span className="bento-swatch" aria-hidden="true" />
              <span>{scopeLabel(key)}</span><strong>{number(amount)}</strong><span>{number(total ? amount / total * 100 : 0)}%</span>
            </button>
          </li>)}
        </ul>
        <p className="bento-caption">Select a scope to update the footprint chart.</p>
      </article>
      <ReductionPortfolioCard />
      <SavingsProgress />
      <article className="bento-card bento-sources">
        <h3>Top emission sources</h3>
        <ul>{sources.map(source => <li key={source.id}>
          <div><span>{source.name}</span><strong>{number(source.emissions)} tCO₂e</strong></div>
          <span className="bento-source-track" aria-hidden="true"><span key={data.year} style={{ width: `${source.emissions / Math.max(1, sources[0].emissions) * 100}%` }} /></span>
        </li>)}</ul>
      </article>
      <article className="bento-card bento-activity">
        <h3>Recent reporting months</h3>
        <ul>{data.monthly.slice(-9).reverse().map(month => <li key={month.month}>
          <span>{month.month} {data.year}</span><strong>{number(month.total)} tCO₂e</strong>
        </li>)}</ul>
        <ActionLink variant="secondary" href="#records">View activity records</ActionLink>
      </article>
      <article className="bento-card bento-footprint">
        <header><h3>Carbon footprint</h3>
          <SelectField label="Footprint scope" value={scope} onChange={event => setScope(event.target.value as typeof scope)}>
            <option value="all">All scopes</option>
            {scopeKeys.map(key => <option key={key} value={key}>{scopeLabel(key)}</option>)}
          </SelectField>
        </header>
        <figure>
          <figcaption className="bento-footprint-caption">
            <span className="metadata">Monthly sample emissions · tCO₂e</span>
            {peakIndex >= 0 && <span className="bento-peak metadata">Peak · {series[peakIndex].month} · {number(highest)}</span>}
          </figcaption>
          <div className="bento-chart">
            <div className="bento-axis" aria-hidden="true">{ticks.map(value => <span key={value}>{number(value)}</span>)}</div>
            <svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id={areaGradient} x2="0" y2="1">
                  <stop offset="0" stopColor="currentColor" stopOpacity=".18" />
                  <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
                </linearGradient>
              </defs>
              <path className="bento-chart-grid" d="M0 13H400 M0 52H400 M0 91H400" />
              <g key={`${scope}-${data.year}`}>
                {points.length > 0 && <path className="bento-footprint-area" d={`${line} L ${points.at(-1)?.x} 91 H ${points[0].x} Z`} fill={`url(#${areaGradient})`} />}
                <path className="bento-line" pathLength="1" d={line} />
              </g>
              {peakIndex >= 0 && <path className="bento-peak-guide" d={`M ${points[peakIndex].x} ${points[peakIndex].y} V 91`} />}
            </svg>
            {peakIndex >= 0 && <span className="bento-peak-dot" aria-hidden="true"
              style={{ '--peak-x': points[peakIndex].x / 400, top: `${points[peakIndex].y}%` } as CSSProperties} />}
          </div>
          <div className="bento-months" aria-hidden="true">{series.map(item => <span key={item.month}>{item.month}</span>)}</div>
          <details><summary>View monthly values</summary>
            <table><caption className="visually-hidden">Monthly footprint in tCO₂e</caption><tbody>{series.map(item => <tr key={item.month}><th scope="row">{item.month}</th><td className="numeric">{number(item.amount)}</td></tr>)}</tbody></table>
          </details>
        </figure>
      </article>
    </div>
  </section>;
}


function SavingsProgress() {
  const saved = 3740;
  const goal = 4380;
  const progress = saved / goal;
  const tickCount = 13;
  const gauge = useRef<HTMLButtonElement>(null);
  const inView = useInView(gauge, { once: true, amount: 0.25 });
  const [selected, setSelected] = useState(false);

  return <article className="bento-card bento-context savings-progress" aria-labelledby="savings-progress-title">
    <h3 id="savings-progress-title">Almost there!</h3>
    <button ref={gauge} className="savings-gauge" type="button" aria-pressed={selected}
      aria-label={`Savings progress: ${number(progress * 100)}% of the net zero goal`}
      data-entered={inView} onClick={() => setSelected(!selected)}
      onKeyDown={event => { if (event.key === 'Escape') setSelected(false); }}>
      <svg viewBox="0 0 210 108" aria-hidden="true">
        {Array.from({ length: tickCount }, (_, index) => {
          const angle = Math.PI * (1 - index / (tickCount - 1));
          const x = Math.cos(angle);
          const y = Math.sin(angle);
          return <line key={index} x1={105 + 63 * x} y1={103 - 63 * y}
            x2={105 + 101 * x} y2={103 - 101 * y} data-complete={index < Math.floor(progress * tickCount)}
            style={{ '--segment-delay': `${index * 18}ms` } as CSSProperties} />;
        })}
      </svg>
      <span className="savings-gauge-badge" aria-hidden="true">{number(progress * 100)}% of goal</span>
    </button>
    <dl className="savings-values">
      <div><dt>Total saved</dt><dd>{number(saved)} <span>kg CO₂</span></dd></div>
      <div><dt>Net zero goal</dt><dd>{number(goal)} <span>kg CO₂</span></dd></div>
    </dl>
  </article>;
}
