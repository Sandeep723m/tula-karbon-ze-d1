import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { useInView } from 'motion/react';
import { ArrowDownUp, EllipsisVertical, ListFilter } from 'lucide-react';
import { DEFAULT_REPORTING_YEAR, DEMO_DASHBOARD_METRICS, REPORTING_YEARS } from '../../data/emissionsData';
import type { YearEmissionsData } from '../../types';
import { ActionLink, SelectField } from './Controls';
import { ReductionPortfolioCard } from './ReductionPortfolioCard';

const scopeKeys = ['scope1', 'scope2', 'scope3'] as const;
type ScopeKey = typeof scopeKeys[number];
type MonthSort = 'newest' | 'oldest' | 'highest';
const sortOptions = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'highest', label: 'Highest emissions first' },
] as const;
const number = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format;
const scopeDescriptions = { scope1: 'Direct emissions', scope2: 'Purchased energy', scope3: 'Value chain' };
const shareLabel = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 0 }).format;
const scopeLabel = (key: ScopeKey) => `Scope ${key.slice(-1)}`;

export function EmissionsBento({ data, onYearChange }: { data: YearEmissionsData; onYearChange: (year: number) => void }) {
  const footprintFill = useId();
  const [scope, setScope] = useState<'all' | ScopeKey>('all');
  const [monthSort, setMonthSort] = useState<MonthSort>('newest');
  const [hoveredScope, setHoveredScope] = useState<ScopeKey | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const scopes = scopeKeys.map(key => ({ key, amount: data.scopes[key].value }));
  const total = scopes.reduce((sum, item) => sum + item.amount, 0);
  const first = total ? scopes[0].amount / total * 100 : 0;
  const second = total ? first + scopes[1].amount / total * 100 : 0;
  const scopeOffsets = [0, first, second];
  const largestScope = scopes.reduce((largest, item) => item.amount > largest.amount ? item : largest);
  const operatingShare = total ? (scopes[0].amount + scopes[1].amount) / total : 0;
  const scopePreview = scopes.find(item => item.key === (hoveredScope ?? scope));

  function toggleScope(key: ScopeKey) {
    setScope(current => current === key ? 'all' : key);
  }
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
  const activeIndex = hoveredMonth ?? selectedMonth ?? peakIndex;
  const activeMonth = series[activeIndex];
  const activePoint = points[activeIndex];
  const sliderIndex = selectedMonth ?? Math.max(0, peakIndex);
  const sliderMonth = series[sliderIndex];
  const line = points.map((point, index) => {
    const previous = points[index - 1];
    if (!previous) return `M ${point.x} ${point.y}`;
    const mid = (previous.x + point.x) / 2;
    return `C ${mid} ${previous.y}, ${mid} ${point.y}, ${point.x} ${point.y}`;
  }).join(' ');
  const recentMonths = data.monthly.slice(-9);
  if (monthSort === 'newest') recentMonths.reverse();
  if (monthSort === 'highest') recentMonths.sort((a, b) => b.total - a.total);
  const sources = [...data.topSources].sort((a, b) => b.emissions - a.emissions).slice(0, 3);

  return <section className="workspace-section workspace-bento" aria-labelledby="bento-title">
    <div className="bento-heading">
      <h2 id="bento-title">Emissions at a glance</h2>
      <EmissionsToolbar year={data.year} scope={scope} monthSort={monthSort}
        onYearChange={onYearChange} onScopeChange={setScope} onSortChange={setMonthSort}
        onReset={() => {
          onYearChange(DEFAULT_REPORTING_YEAR);
          setScope('all');
          setMonthSort('newest');
          setHoveredMonth(null);
          setSelectedMonth(null);
        }} />
    </div>
    <div className="bento-grid">
      <article className="bento-card bento-breakdown">
        <header className="bento-scope-header">
          <h3>Emissions by scope</h3>
          <span className="metadata">FY {data.year}</span>
        </header>
        <div className="bento-scope-composition">
          <div className="bento-donut">
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <circle className="bento-donut-track" cx="80" cy="80" r="65" />
              {scopes.map(({ key, amount }, index) => {
                const share = total ? amount / total * 100 : 0;
                const gap = Math.min(.65, share / 3);
                const arc = share - gap;
                return share > 0 && <circle key={key} className="bento-donut-segment" data-scope={key}
                  data-active={scopePreview?.key === key} data-muted={!!scopePreview && scopePreview.key !== key}
                  cx="80" cy="80" r="65" pathLength="100"
                  strokeDasharray={`${arc} ${100 - arc}`} strokeDashoffset={-(scopeOffsets[index] + gap / 2)}
                  transform="rotate(-90 80 80)"
                  onPointerEnter={() => setHoveredScope(key)} onPointerLeave={() => setHoveredScope(null)}
                  onClick={() => toggleScope(key)} />;
              })}
            </svg>
            <span className="bento-donut-center">
              <strong>{number(scopePreview?.amount ?? total)}</strong>
              <small>{scopePreview ? `${scopeLabel(scopePreview.key)} · ` : ''}tCO₂e</small>
            </span>
          </div>
          <ul className="bento-scope-list">
            {scopes.map(({ key, amount }) => <li key={key}>
              <button type="button" aria-pressed={scope === key} data-scope={key}
                onClick={() => toggleScope(key)}
                onPointerEnter={() => setHoveredScope(key)} onPointerLeave={() => setHoveredScope(null)}
                onFocus={() => setHoveredScope(key)} onBlur={() => setHoveredScope(null)}>
                <span className="bento-swatch" aria-hidden="true" />
                <span className="bento-scope-name">{scopeLabel(key)}<small>{scopeDescriptions[key]}</small></span>
                <span className="bento-scope-value"><strong>{number(amount)}</strong><span>{shareLabel(total ? amount / total : 0)}</span></span>
              </button>
            </li>)}
          </ul>
        </div>
        <section className="bento-scope-summary" aria-labelledby="bento-scope-summary-title">
          <h4 id="bento-scope-summary-title">Scope mix at a glance</h4>
          <dl>
            <div>
              <dt>Largest contributor</dt>
              <dd><strong>{total ? shareLabel(largestScope.amount / total) : '—'}</strong>
                {total > 0 && <span>{scopeLabel(largestScope.key)} · {scopeDescriptions[largestScope.key]}</span>}</dd>
            </div>
            <div>
              <dt>Scope 1 + 2 share</dt>
              <dd><strong>{total ? shareLabel(operatingShare) : '—'}</strong><span>Using location-based Scope 2</span></dd>
            </div>
          </dl>
        </section>
      </article>
      <ReductionPortfolioCard year={data.year} />
      <SavingsProgress year={data.year} />
      <article className="bento-card bento-sources">
        <h3>Top emission sources</h3>
        <ul>{sources.map((source, index) => <li key={source.id} data-leading={index === 0}>
          <div><span>{source.name}</span><strong>{number(source.emissions)} tCO₂e</strong></div>
          <span className="bento-source-track" aria-hidden="true"><span key={data.year} style={{ width: `${source.emissions / Math.max(1, sources[0].emissions) * 100}%` }} /></span>
        </li>)}</ul>
      </article>
      <article className="bento-card bento-activity">
        <h3>Recent reporting months</h3>
        <ul>{recentMonths.map(month => <li key={month.month}>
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
            {activeMonth && <span className="bento-peak metadata" data-active={selectedMonth !== null}
              data-hovered={hoveredMonth !== null}>
              {hoveredMonth === null && selectedMonth === null && 'Peak · '}
              {activeMonth.month} · {number(activeMonth.amount)} tCO₂e
            </span>}
          </figcaption>
          <div className="bento-chart">
            <div className="bento-axis" aria-hidden="true">{ticks.map(value => <span key={value}>{number(value)}</span>)}</div>
            <div className="bento-chart-surface"
              data-selected={selectedMonth !== null}
              onPointerMove={event => {
                if (event.pointerType === 'touch' || !points.length) return;
                const bounds = event.currentTarget.getBoundingClientRect();
                const x = (event.clientX - bounds.left) / bounds.width * 400;
                setHoveredMonth(Math.min(points.length - 1, Math.max(0, Math.round((x - 3) / 394 * (points.length - 1)))));
              }}
              onPointerLeave={() => setHoveredMonth(null)}>
              <svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
                <defs><linearGradient id={footprintFill} x1="0%" x2="0%" y1="0%" y2="100%">
                  <stop className="bento-footprint-fill-start" offset="0%" />
                  <stop className="bento-footprint-fill-end" offset="100%" />
                </linearGradient></defs>
                <path className="bento-chart-grid" d="M0 13H400 M0 52H400 M0 91H400" />
                <g key={`${scope}-${data.year}`}>
                  {points.length > 0 && <path className="bento-footprint-area" style={{ fill: `url(#${footprintFill})` }} d={`${line} L ${points.at(-1)?.x} 91 H ${points[0].x} Z`} />}
                  <path className="bento-line" d={line} />
                </g>
                {activePoint && <path className="bento-peak-guide" d={`M ${activePoint.x} ${activePoint.y} V 91`} />}
              </svg>
              {activePoint && <span className="bento-peak-dot" aria-hidden="true"
                style={{ '--peak-x': activePoint.x / 400, top: `${activePoint.y}%` } as CSSProperties} />}
              {sliderMonth && <input className="bento-chart-scrubber" type="range" min={0} max={series.length - 1}
                value={sliderIndex} aria-label="Explore monthly footprint"
                aria-valuetext={`${sliderMonth.month}, ${number(sliderMonth.amount)} tonnes CO₂ equivalent`}
                onChange={event => { setHoveredMonth(null); setSelectedMonth(Number(event.target.value)); }}
                onKeyDown={event => {
                  if (event.key === 'Escape') { setHoveredMonth(null); setSelectedMonth(null); }
                }} />}
            </div>
          </div>
          <div className="bento-months" aria-hidden="true">{series.map(item => <span key={item.month}>{item.month}</span>)}</div>

        </figure>
      </article>
    </div>
  </section>;
}


type ToolbarPanel = 'sort' | 'filter' | 'more';

function EmissionsToolbar({ year, scope, monthSort, onYearChange, onScopeChange, onSortChange, onReset }: {
  year: number;
  scope: 'all' | ScopeKey;
  monthSort: MonthSort;
  onYearChange: (year: number) => void;
  onScopeChange: (scope: 'all' | ScopeKey) => void;
  onSortChange: (sort: MonthSort) => void;
  onReset: () => void;
}) {
  const popupId = useId();
  const toolbar = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<ToolbarPanel | null>(null);

  useEffect(() => {
    if (!panel) return;
    const initialOption = popup.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ??
      popup.current?.querySelector<HTMLElement>('button, a');
    initialOption?.focus();
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !toolbar.current?.contains(event.target)) setPanel(null);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [panel]);

  function close() {
    setPanel(null);
    trigger.current?.focus();
  }

  return <div className="bento-toolbar" ref={toolbar} role="group" aria-label="Emissions at a glance controls"
    onKeyDown={event => {
      if (panel && event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    }}>
    {([
      { key: 'sort', label: 'Sort', icon: ArrowDownUp, applied: monthSort !== 'newest' },
      { key: 'filter', label: 'Filter', icon: ListFilter, applied: scope !== 'all' || year !== DEFAULT_REPORTING_YEAR },
      { key: 'more', label: 'More options', icon: EllipsisVertical, applied: false },
    ] as const).map(({ key, label, icon: Icon, applied }) => <button type="button" key={key}
      className="bento-toolbar-button" aria-expanded={panel === key} aria-controls={panel === key ? popupId : undefined}
      aria-label={key === 'more' ? label : undefined} data-applied={applied}
      onClick={event => {
        trigger.current = event.currentTarget;
        setPanel(panel === key ? null : key);
      }}>
      <Icon size={15} aria-hidden="true" />
      {key !== 'more' && label}
    </button>)}
    {panel && <div className="bento-toolbar-panel" ref={popup} id={popupId}>
      {panel === 'sort' && <>
        <p>Sort recent reporting months</p>
        {sortOptions.map(({ value, label }) => <button type="button" key={value}
          aria-pressed={monthSort === value} onClick={() => { onSortChange(value); close(); }}>{label}</button>)}
      </>}
      {panel === 'filter' && <>
        <SelectField label="Dashboard reporting year" aria-label="Dashboard reporting year" value={year} onChange={event => {
          onYearChange(Number(event.target.value));
        }}>
          {[...REPORTING_YEARS].reverse().map(option => <option key={option}>{option}</option>)}
        </SelectField>
        <p>Filter carbon footprint</p>
        {(['all', ...scopeKeys] as const).map(value => <button type="button" key={value}
          aria-pressed={scope === value} onClick={() => { onScopeChange(value); close(); }}>
          {value === 'all' ? 'All scopes' : scopeLabel(value)}
        </button>)}
      </>}
      {panel === 'more' && <>
        <button type="button" onClick={() => { onReset(); close(); }}>Reset sort and filter</button>
        <a href="#trends" onClick={() => setPanel(null)}>View trends &amp; pathway</a>
      </>}
    </div>}
  </div>;
}

function SavingsProgress({ year }: { year: number }) {
  const { saved, goal } = DEMO_DASHBOARD_METRICS[year];
  const progress = saved / goal;
  const tickCount = 33;
  const filledTicks = Math.round(progress * tickCount);
  const progressValue = `${number(progress * 100)}%`;
  const gauge = useRef<HTMLButtonElement>(null);
  const inView = useInView(gauge, { once: true, amount: 0.25 });
  const [selected, setSelected] = useState(false);

  const progressLabel = selected ? `${number(goal - saved)} kg CO₂ to go` : 'of net zero goal';

  return <article className="bento-card bento-context savings-progress" aria-labelledby="savings-progress-title">
    <h3 id="savings-progress-title">Almost there!</h3>
    <button ref={gauge} className="savings-gauge" type="button" aria-pressed={selected}
      aria-label={`${progressValue} ${progressLabel}. Toggle remaining savings`}
      data-entered={inView} onClick={() => setSelected(!selected)}
      onKeyDown={event => { if (event.key === 'Escape') setSelected(false); }}>
      <svg viewBox="0 0 272 145" aria-hidden="true">
        {Array.from({ length: tickCount }, (_, index) => {
          const angle = Math.PI * (1 - index / (tickCount - 1));
          const x = Math.cos(angle);
          const y = Math.sin(angle);
          const band = index >= filledTicks ? 'remaining'
            : index < tickCount * .54 ? 'early' : index < tickCount * .75 ? 'middle' : 'late';
          return <line key={index} x1={136 + 102 * x} y1={135 - 102 * y}
            x2={136 + 127 * x} y2={135 - 127 * y} data-band={band}
            style={{ '--segment-delay': `${index * 12}ms` } as CSSProperties} />;
        })}
      </svg>
      <span className="savings-gauge-reading" aria-hidden="true">
        <strong>{progressValue}</strong>
        <span>{progressLabel}</span>
      </span>
    </button>
    <dl className="savings-values">
      <div><dt>Total saved</dt><dd>{number(saved)} <span>kg CO₂</span></dd></div>
      <div><dt>Net zero goal</dt><dd>{number(goal)} <span>kg CO₂</span></dd></div>
    </dl>
  </article>;
}
