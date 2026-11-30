import { useState, type CSSProperties } from 'react';
import type { YearEmissionsData } from '../../types';
import { ActionLink, SelectField } from './Controls';
import { ReductionPortfolioCard } from './ReductionPortfolioCard';

const scopeKeys = ['scope1', 'scope2', 'scope3'] as const;
type ScopeKey = typeof scopeKeys[number];
const number = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format;
const scopeLabel = (key: ScopeKey) => `Scope ${key.slice(-1)}`;

export function EmissionsBento({ data }: { data: YearEmissionsData }) {
  const [scope, setScope] = useState<'all' | ScopeKey>('all');
  const scopes = scopeKeys.map(key => ({ key, amount: data.scopes[key].value }));
  const total = scopes.reduce((sum, item) => sum + item.amount, 0);
  const first = total ? scopes[0].amount / total * 100 : 0;
  const second = total ? first + scopes[1].amount / total * 100 : 0;
  const series = data.monthly.map(month => ({ month: month.month, amount: scope === 'all' ? month.total : month[scope] }));
  const max = Math.max(1, ...series.map(item => item.amount));
  const points = series.map(({ amount }, index) => ({ x: 3 + index * 394 / Math.max(1, series.length - 1), y: 91 - amount / max * 78 }));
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
      <article className="bento-card bento-context">
        <h3>Reporting basis</h3>
        <p>Scope 2 uses the location-based method. Biogenic CO₂ is reported separately from gross emissions.</p>
        <ActionLink href="#trends">Explore trends &amp; pathway</ActionLink>
      </article>
      <article className="bento-card bento-sources">
        <h3>Top emission sources</h3>
        <ul>{sources.map(source => <li key={source.id}>
          <div><span>{source.name}</span><strong>{number(source.emissions)} tCO₂e</strong></div>
          <span className="bento-source-track" aria-hidden="true"><span key={data.year} style={{ width: `${source.emissions / Math.max(1, sources[0].emissions) * 100}%` }} /></span>
        </li>)}</ul>
      </article>
      <article className="bento-card bento-activity">
        <h3>Recent reporting months</h3>
        <ul>{data.monthly.slice(-4).reverse().map(month => <li key={month.month}>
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
          <figcaption className="metadata">Monthly emissions · tCO₂e</figcaption>
          <div className="bento-chart">
          <div className="bento-axis" aria-hidden="true"><span>{number(max)}</span><span>{number(max / 2)}</span><span>0</span></div>
          <svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="bento-chart-grid" d="M0 13H400 M0 52H400 M0 91H400" />
            <path key={`${scope}-${data.year}`} className="bento-line" pathLength="1" d={line} />
          </svg>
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
