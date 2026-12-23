import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { DEMO_DASHBOARD_METRICS } from '../../data/emissionsData';
import { ledgerLink, ledgerNumber, type LedgerFilters } from '../../data/demoLedger';
import type { YearEmissionsData } from '../../types';
import { ActionLink, SelectField } from './Controls';
import { ReductionPortfolioCard } from './ReductionPortfolioCard';

const scopeKeys = ['scope1', 'scope2', 'scope3'] as const;
type ScopeKey = typeof scopeKeys[number];
type MonthSort = 'newest' | 'oldest' | 'highest';
type PeakPeriod = 'weekly' | 'workweek' | 'weekend';
const sortOptions = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'highest', label: 'Highest emissions first' },
] as const;
const number = ledgerNumber;
const shareLabelWithDecimal = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 }).format;
const scopeLabel = (key: ScopeKey) => `Scope ${key.slice(-1)}`;
const peakEmissionHours = [
  { day: 'Mon', values: [1, 1, 2, 2, 2, 4, 2, 1] },
  { day: 'Tue', values: [1, 1, 2, 2, 3, 4, 3, 1] },
  { day: 'Wed', values: [1, 1, 2, 3, 3, 3, 2, 1] },
  { day: 'Thu', values: [1, 1, 2, 2, 3, 3, 2, 1] },
  { day: 'Fri', values: [1, 2, 4, 4, 5, 5, 4, 2] },
  { day: 'Sat', values: [1, 2, 4, 5, 5, 4, 3, 1] },
  { day: 'Sun', values: [1, 1, 2, 3, 3, 2, 2, 1] },
];
const peakHours = ['12AM', '3AM', '6AM', '9AM', '12PM', '3PM', '6PM', '9PM'];

export function EmissionsBento({ data, filters, children }: { data: YearEmissionsData; filters: LedgerFilters; children?: ReactNode }) {
  const footprintFill = useId();
  const footprintCard = useRef<HTMLElement>(null);
  const footprintInView = useInView(footprintCard, { once: true, amount: 0.25 });
  const scopeBar = useRef<SVGSVGElement>(null);
  const scopeBarInView = useInView(scopeBar, { once: true, amount: 0.4 });
  const reduceMotion = useReducedMotion();
  const [scope, setScope] = useState<'all' | ScopeKey>('all');
  const [monthSort, setMonthSort] = useState<MonthSort>('newest');
  const [peakPeriod, setPeakPeriod] = useState<PeakPeriod>('weekly');
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [hoveredScope, setHoveredScope] = useState<ScopeKey | null>(null);
  const scopes = scopeKeys.map(key => ({ key, amount: data.scopes[key].value }));
  const total = data.totalEmissions;
  const activeScope = hoveredScope ?? (scope === 'all' ? null : scope);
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
  const recentMonths = data.monthly.slice(-8);
  if (monthSort === 'newest') recentMonths.reverse();
  if (monthSort === 'highest') recentMonths.sort((a, b) => b.total - a.total);
  const sources = [...data.topSources].sort((a, b) => b.emissions - a.emissions).slice(0, 8);
  const visiblePeakDays = peakPeriod === 'workweek' ? peakEmissionHours.slice(0, 5)
    : peakPeriod === 'weekend' ? peakEmissionHours.slice(5) : peakEmissionHours;

  return <section className="workspace-section workspace-bento" aria-labelledby="bento-title">
    <div className="bento-heading"><h2 id="bento-title">Emissions at a glance</h2></div>
    <div className="bento-grid">
      <article className="bento-card bento-breakdown">
        <header className="bento-scope-header"><h3>Emissions by scope</h3><span className="metadata">Total reported emissions</span></header>
        <div className="bento-scope-total"><strong>{number(total)} <span>tCO₂e</span></strong></div>
        <div className="bento-scope-composition">
          <ScopePatternBar svgRef={scopeBar} scopes={scopes} total={total} activeScope={activeScope}
            selectedScope={scope === 'all' ? null : scope} entered={scopeBarInView} reduceMotion={reduceMotion}
            onHover={setHoveredScope} onToggle={toggleScope} />
          <ul className="bento-scope-list bento-scope-summary-list" aria-label="Emissions scope summary">
            {scopes.map(({ key, amount }) => <li key={key}>
              <button type="button" aria-pressed={scope === key} data-scope={key}
                onMouseEnter={() => setHoveredScope(key)} onMouseLeave={() => setHoveredScope(null)}
                onFocus={() => setHoveredScope(key)} onBlur={() => setHoveredScope(null)}
                onClick={() => toggleScope(key)}>
                <span className="bento-swatch" aria-hidden="true" />
                <span className="bento-scope-name">{scopeLabel(key)}<small>{key === 'scope1' ? 'Direct emissions' : key === 'scope2' ? 'Purchased energy' : 'Value chain emissions'}</small></span>
                <span className="bento-scope-value"><strong>{number(amount)}</strong></span>
              </button>
            </li>)}
          </ul>
        </div>
      </article>
      <ReductionJourneyCard data={data} />
      <ReductionPortfolioCard year={data.year} />
      <SavingsProgress year={data.year} />
      <article className="bento-card bento-sources" aria-labelledby="top-emission-sources-title">
        <header className="bento-sources-header">
          <h3 id="top-emission-sources-title">Top emission sources</h3>
          <a className="bento-sources-view-all" href={ledgerLink('sources', filters)}>View all<span className="visually-hidden"> emission sources</span></a>
        </header>
        <ul className="bento-source-list">{sources.map((source, index) => {
          const direction = source.trend > 0 ? 'Increasing' : source.trend < 0 ? 'Reducing' : 'Stable';
          const scope = source.primaryScope.replace('Scope ', 'S');
          return <li key={source.id} data-leading={index === 0} data-trend={source.trend > 0 ? 'up' : source.trend < 0 ? 'down' : 'stable'}>
            <span className="bento-source-icon" aria-hidden="true">{scope}</span>
            <span className="bento-source-details">
              <a href={ledgerLink('records', { ...filters, source: source.id })}>{source.name}</a>
            </span>
            <span className="bento-source-reading">
              <strong>{number(source.emissions)} tCO₂e</strong>
              {source.trend !== 0 && <small>{direction} · {Math.abs(source.trend).toFixed(1)}%</small>}
            </span>
          </li>;
        })}</ul>
      </article>
      <article className="bento-card bento-activity">
        <header className="bento-activity-header">
          <h3>Recent reporting months</h3>
          <SelectField label="Sort months" aria-label="Sort months" value={monthSort} onChange={event => setMonthSort(event.target.value as MonthSort)}>
            {sortOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </SelectField>
        </header>
        <ul>{recentMonths.map(month => <li key={month.month}>
          <span>{month.month}</span><strong>{number(month.total)} tCO₂e</strong>
        </li>)}</ul>
        <ActionLink variant="secondary" href={ledgerLink('records', filters)}>View activity records</ActionLink>
      </article>
      <article ref={footprintCard} className="bento-card bento-footprint" data-in-view={footprintInView}>
        <header><h3>Carbon footprint</h3>
          <SelectField label="Footprint scope" value={scope} onChange={event => setScope(event.target.value as typeof scope)}>
            <option value="all">All scopes</option>
            {scopeKeys.map(key => <option key={key} value={key}>{scopeLabel(key)}</option>)}
          </SelectField>
        </header>
        <figure>
          <figcaption className="bento-footprint-caption">
            <span className="metadata">tCO₂e</span>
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
          <div className="bento-months" aria-hidden="true">{series.map((item, index) =>
            <span key={item.month}>{index % Math.ceil(series.length / 12) === 0 || index === series.length - 1 ? item.month : ''}</span>)}</div>
          <details className="footprint-data"><summary>Chart data</summary>
            <div className="table-scroll" role="region" aria-label="Monthly footprint data" tabIndex={0}>
              <table><thead><tr><th scope="col">Month</th><th scope="col" className="numeric">tCO₂e</th></tr></thead>
                <tbody>{series.map(item => <tr key={item.month}><th scope="row">{item.month}</th><td className="numeric">{number(item.amount)}</td></tr>)}</tbody>
              </table>
            </div>
          </details>

        </figure>
      </article>
      <article className="bento-card bento-peak-hours" data-period={peakPeriod}>
        <header className="bento-peak-hours-header">
          <h3>Peak emission hours</h3>
          <SelectField label="Peak emission period" aria-label="Peak emission period" value={peakPeriod} onChange={event => setPeakPeriod(event.target.value as PeakPeriod)}>
            <option value="weekly">Weekly</option>
            <option value="workweek">Workweek</option>
            <option value="weekend">Weekend</option>
          </SelectField>
        </header>
        <div className="peak-hours-chart" role="img" aria-label={`${peakPeriod === 'weekly' ? 'Weekly' : peakPeriod === 'workweek' ? 'Workweek' : 'Weekend'} peak emission intensity by day and time. Highest intensity is Friday and Saturday around midday.`}>
          <div className="peak-hours-days" aria-hidden="true">{visiblePeakDays.map(({ day }) => <span key={day}>{day}</span>)}</div>
          <div className="peak-hours-plot">
            {visiblePeakDays.map(({ day, values }) => <div className="peak-hours-row" key={day}>
              {values.map((level, index) => <span key={`${day}-${peakHours[index]}`} data-level={level} aria-hidden="true" />)}
            </div>)}
          </div>
          <div className="peak-hours-times" aria-hidden="true">{peakHours.map(hour => <span key={hour}>{hour}</span>)}</div>
        </div>
        <div className="peak-hours-legend" aria-hidden="true"><span>Low</span><span className="peak-hours-gradient" /><span>High</span></div>
      </article>
    </div>
    {children}
  </section>;
}

type JourneyGroup = { id: 'baseline' | 'previous' | 'current' | 'target'; label: string; value: number };

function ReductionJourneyCard({ data }: { data: YearEmissionsData }) {
  const journey = useRef<HTMLElement>(null);
  const entered = useInView(journey, { once: true, amount: 0.25 });
  const reduceMotion = useReducedMotion();
  const [selected, setSelected] = useState<JourneyGroup['id'] | null>(null);
  const [hovered, setHovered] = useState<JourneyGroup['id'] | null>(null);
  const target = data.totalEmissions - data.deviationFromTarget;
  const hasTarget = Number.isFinite(target) && target > 0;
  const groups: JourneyGroup[] = [
    { id: 'baseline', label: 'Baseline', value: data.baselineYear },
    { id: 'previous', label: 'Previous year', value: data.previousYear },
    { id: 'current', label: 'Current year', value: data.totalEmissions },
    ...(hasTarget ? [{ id: 'target' as const, label: 'Configured target', value: target }] : []),
  ];
  const active = hovered ?? selected;
  const activeGroup = groups.find(group => group.id === active);
  const maximum = Math.max(...groups.map(group => group.value), 1);
  const baselineDelta = data.baselineYear - data.totalEmissions;
  const targetDelta = hasTarget ? data.totalEmissions - target : 0;

  return <article ref={journey} className="bento-card bento-journey" aria-labelledby="reduction-journey-title">
    <header className="journey-header"><div><h3 id="reduction-journey-title">Emissions reduction journey</h3></div><span className="metadata">FY {data.year}</span></header>
    {!hasTarget ? <p className="journey-empty" role="status">A configured emissions target is not available for this reporting view.</p> : <>
      <p className="journey-readout" aria-live="polite">{activeGroup && <><strong>{activeGroup.label}</strong> · {number(activeGroup.value)} tCO₂e</>}</p>
      <div className="journey-chart" role="group" aria-label="Emissions reduction journey">
        {groups.map((group, groupIndex) => {
          const isActive = active === group.id;
          const isDimmed = active !== null && !isActive;
          const height = Math.max(4, group.value / maximum * 100);
          return <button key={group.id} className="journey-group" type="button" data-journey={group.id}
            data-active={isActive || undefined} data-dimmed={isDimmed || undefined} aria-pressed={selected === group.id}
            aria-label={`${group.label}, ${number(group.value)} tonnes CO₂ equivalent`}
            onMouseEnter={() => setHovered(group.id)} onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(group.id)} onBlur={() => setHovered(null)}
            onClick={() => setSelected(current => current === group.id ? null : group.id)}
            onKeyDown={event => { if (event.key === 'Escape') { setSelected(null); setHovered(null); } }}>
            <span className="journey-value">{number(group.value)}</span>
            <span className="journey-label">{group.label}</span>
            <span className="journey-capsules" aria-hidden="true">
              {Array.from({ length: 10 }, (_, index) => <motion.span key={index}
                initial={reduceMotion ? false : { height: '0%' }}
                animate={reduceMotion ? undefined : { height: entered ? `${height}%` : '0%' }}
                transition={{ duration: reduceMotion ? 0 : .32, delay: index * .018 + groupIndex * .05, ease: [0.2, 0.8, 0.2, 1] }} />)}
            </span>
          </button>;
        })}
      </div>
      <dl className="journey-summary">
        <div><dt>{baselineDelta >= 0 ? 'Reduced from baseline' : 'Above baseline'}</dt><dd>{number(Math.abs(baselineDelta))} tCO₂e</dd></div>
        <div><dt>{targetDelta > 0 ? 'Remaining to target' : 'Target position'}</dt><dd>{targetDelta > 0 ? `${number(targetDelta)} tCO₂e` : `${number(Math.abs(targetDelta))} tCO₂e below target`}</dd></div>
      </dl>
    </>}
  </article>;
}

type ScopePatternBarProps = {
  svgRef: RefObject<SVGSVGElement | null>;
  scopes: { key: ScopeKey; amount: number }[];
  total: number;
  activeScope: ScopeKey | null;
  selectedScope: ScopeKey | null;
  entered: boolean;
  reduceMotion: boolean | null;
  onHover: (key: ScopeKey | null) => void;
  onToggle: (key: ScopeKey) => void;
};

const scopePatternNames: Record<ScopeKey, string> = {
  scope1: 'Diagonal capsules',
  scope2: 'Continuous solid bar',
  scope3: 'Segmented blocks',
};

const scopeDescriptions: Record<ScopeKey, string> = {
  scope1: 'Direct emissions',
  scope2: 'Purchased energy',
  scope3: 'Value chain emissions',
};

const ScopePatternBar = ({ svgRef, scopes, total, activeScope, selectedScope, entered, reduceMotion, onHover, onToggle }: ScopePatternBarProps) => {
  const width = 1000;
  const height = 76;
  const chartY = 34;
  const chartHeight = 32;
  const separation = 4;
  let cursor = 0;
  const segments = scopes.map((item, index) => {
    const rawWidth = total ? item.amount / total * width : 0;
    const segmentWidth = Math.max(0, rawWidth - (index === scopes.length - 1 ? 0 : separation));
    const segment = { ...item, x: cursor, width: segmentWidth, share: total ? item.amount / total : 0 };
    cursor += rawWidth;
    return segment;
  });

  function keyDown(event: KeyboardEvent<SVGRectElement>, key: ScopeKey) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onToggle(key);
    }
    if (event.key === 'Escape') event.currentTarget.blur();
  }

  return <div className="scope-pattern-wrap">
    <svg ref={svgRef} className="scope-pattern-bar" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none"
      role="group" aria-label="Emissions by scope. Select a scope to filter the footprint chart.">
      {segments.map((segment, index) => {
      const isEmphasised = activeScope === null || activeScope === segment.key;
      const isSelected = selectedScope === segment.key;
      const labelX = Math.min(width - 42, Math.max(20, segment.x + segment.width / 2));
      const initial = reduceMotion ? false : { scaleX: 0, opacity: 0.45 };
      const animation = reduceMotion ? undefined : { scaleX: entered ? 1 : 0, opacity: isEmphasised ? 1 : 0.32 };
      const transition = { duration: reduceMotion ? 0 : .4, delay: index * .06, ease: [0.2, 0.8, 0.2, 1] as const };
      const common = {
        className: `scope-pattern-segment scope-pattern-segment--${segment.key}`,
        'data-active': activeScope === segment.key || undefined,
        'data-selected': isSelected || undefined,
        style: { transformBox: 'fill-box', transformOrigin: 'left center' } as CSSProperties,
      };
      const hitArea = <rect className="scope-pattern-hit-area" x={segment.x} y={chartY - 4} width={segment.width} height={chartHeight + 8}
        role="button" tabIndex={0} aria-pressed={isSelected} aria-label={`${scopeLabel(segment.key)}, ${scopeDescriptions[segment.key]}, ${number(segment.amount)} tonnes CO₂ equivalent, ${shareLabelWithDecimal(segment.share)}. ${scopePatternNames[segment.key]}.`}
        onMouseEnter={() => onHover(segment.key)} onMouseLeave={() => onHover(null)}
        onFocus={() => onHover(segment.key)} onBlur={() => onHover(null)} onClick={() => onToggle(segment.key)} onKeyDown={event => keyDown(event, segment.key)} />;

      return <g key={segment.key} className="scope-pattern-group">
        <line className="scope-pattern-tick" x1={labelX} x2={labelX} y1="21" y2="29" />
        <motion.g {...common} initial={initial} animate={animation} transition={transition}>
          {segment.key === 'scope1' && <ScopeOneCapsules x={segment.x} width={segment.width} y={chartY} height={chartHeight} />}
          {segment.key === 'scope2' && <rect className="scope-pattern-solid" x={segment.x} y={chartY} width={segment.width} height={chartHeight} rx="4" />}
          {segment.key === 'scope3' && <ScopeThreeBlocks x={segment.x} width={segment.width} y={chartY} height={chartHeight} />}
          {isSelected && <rect className="scope-pattern-selected" x={segment.x - 2} y={chartY - 2} width={segment.width + 4} height={chartHeight + 4} rx="6" />}
        </motion.g>
        {hitArea}
      </g>;
      })}
    </svg>
    <span className="scope-pattern-labels" aria-hidden="true">{segments.map(segment => {
      const position = Math.min(94, Math.max(5, (segment.x + segment.width / 2) / width * 100));
      return <span key={segment.key} className="scope-pattern-label" style={{ left: `${position}%` }}>{shareLabelWithDecimal(segment.share)}</span>;
    })}</span>
  </div>;
};

function ScopeOneCapsules({ x, width, y, height }: { x: number; width: number; y: number; height: number }) {
  const capsuleWidth = 6;
  const gap = 5;
  const count = Math.max(1, Math.floor((width + gap) / (capsuleWidth + gap)));
  return <g className="scope-pattern-capsules">{Array.from({ length: count }, (_, index) =>
    <rect key={index} x={x + index * (capsuleWidth + gap) + 2} y={y} width={capsuleWidth} height={height} rx="3" transform={`rotate(13 ${x + index * (capsuleWidth + gap) + 5} ${y + height / 2})`} />
  )}</g>;
}

function ScopeThreeBlocks({ x, width, y, height }: { x: number; width: number; y: number; height: number }) {
  const gap = 7;
  const count = Math.max(1, Math.floor((width + gap) / 32));
  const blockWidth = Math.max(3, (width - gap * (count - 1)) / count);
  return <g className="scope-pattern-blocks">{Array.from({ length: count }, (_, index) =>
    <rect key={index} x={x + index * (blockWidth + gap)} y={y} width={blockWidth} height={height} rx="4" />
  )}</g>;
}


function SavingsProgress({ year }: { year: number }) {
  const { saved, goal } = DEMO_DASHBOARD_METRICS[year];
  const progress = saved / goal;
  const tickCount = 33;
  const filledTicks = Math.round(progress * tickCount);
  const progressValue = shareLabelWithDecimal(progress);
  const gauge = useRef<HTMLButtonElement>(null);
  const inView = useInView(gauge, { once: true, amount: 0.25 });
  const [selected, setSelected] = useState(false);

  const progressLabel = selected ? `${number(goal - saved)} kg CO₂ to go` : 'of net zero goal';

  return <article className="bento-card bento-context savings-progress" aria-labelledby="savings-progress-title">
    <header className="savings-header"><h3 id="savings-progress-title">Net zero goal progress</h3><span className="metadata">FY {year} goal</span></header>
    <button ref={gauge} className="savings-gauge" type="button" aria-pressed={selected}
      aria-label={`${progressValue} ${progressLabel}. Toggle remaining savings`}
      data-entered={inView} onClick={() => setSelected(!selected)}
      onKeyDown={event => { if (event.key === 'Escape') setSelected(false); }}>
      <svg viewBox="0 0 272 145" aria-hidden="true">
        {Array.from({ length: tickCount }, (_, index) => {
          const angle = Math.PI * (1 - index / (tickCount - 1));
          const x = Math.cos(angle);
          const y = Math.sin(angle);
          const band = index >= filledTicks ? 'remaining' : 'filled';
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
