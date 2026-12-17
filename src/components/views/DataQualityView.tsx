import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Clock, FileWarning, ShieldCheck } from 'lucide-react';
import { YearEmissionsData } from '../../types';
import { DATA_QUALITY_METRICS } from '../../data/intelligenceData';
import { AnalyticsCard } from '../charts/AnalyticsCard';
import { MicroDotMatrix, SegmentedProgress } from '../charts/AnalyticsCharts';

interface DataQualityViewProps {
  data: YearEmissionsData;
}

const statusStyles = {
  approved: { color: 'var(--status-success)', badge: 'bg-[var(--status-success-surface)] text-[var(--status-success)] border-[var(--status-success-border)]', label: 'Ready' },
  warning: { color: 'var(--status-warning)', badge: 'bg-[var(--status-warning-surface)] text-[var(--status-warning-ink)] border-[var(--status-warning-border)]', label: 'Review' },
  submitted: { color: 'var(--action-primary)', badge: 'bg-[var(--surface-selected)] text-[var(--action-primary)] border-[var(--border-selected)]', label: 'In Progress' }
};

export const DataQualityView: React.FC<DataQualityViewProps> = ({ data }) => {
  const reduceMotion = useReducedMotion();

  const methodSplit = [
    { label: 'Activity-based', pct: 62, color: 'var(--action-primary)' },
    { label: 'Spend-based', pct: 24, color: 'var(--brand-orange)' },
    { label: 'Supplier-specific', pct: 14, color: 'var(--chart-teal)' }
  ];

  const ledgerChecks = [
    { metric: 'Missing activity records', value: '52', scope: 'Utility & Freight Q4', action: 'Sync ERP', state: 'warning' },
    { metric: 'Missing evidence docs', value: '83', scope: 'Scope 3 Logistics', action: 'Request PDFs', state: 'warning' },
    { metric: 'Validation flags', value: '7', scope: 'Unit mismatch', action: 'Resolve', state: 'warning' },
    { metric: 'Inventory snapshot', value: `FY ${data.year}`, scope: 'Current inventory', action: 'View', state: 'ok' }
  ];

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.28 }}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {DATA_QUALITY_METRICS.map((m) => {
          const st = statusStyles[m.status];
          return (
            <div key={m.id} className="glass-card-top p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[length:var(--font-body)] font-semibold text-[var(--text-primary)]">{m.label}</span>
                <span className={`text-[length:var(--font-overline)] font-semibold px-2 py-0.5 rounded-full border ${st.badge}`}>{st.label}</span>
              </div>

              <div className="my-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-data text-[length:var(--font-kpi)] font-semibold text-[var(--text-primary)] leading-none">{m.percent}%</div>
                  <div className="mt-1 font-data text-[length:var(--font-overline)] text-[var(--text-secondary)]">
                    {m.numerator.toLocaleString()} / {m.denominator.toLocaleString()}
                  </div>
                </div>
                <MicroDotMatrix percent={m.percent} color={st.color} />
              </div>

              <div className="pt-2.5 border-t border-[var(--border-subtle)] text-[length:var(--font-overline)] text-[var(--text-secondary)]">{m.detail}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5">
          <AnalyticsCard title="Calculation Methodology Mix">
            <div className="space-y-4 mt-1">
              {methodSplit.map((item) => (
                <SegmentedProgress key={item.label} value={item.pct} segments={24} color={item.color} label={item.label} />
              ))}
            </div>
          </AnalyticsCard>
        </div>

        <div className="xl:col-span-7">
          <AnalyticsCard title="Reporting Readiness & Exceptions">
            <div className="space-y-2.5">
              {ledgerChecks.map((row) => (
                <div key={row.metric} className="rounded-xl border border-[var(--border-subtle)] bg-white/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[length:var(--font-body)]">
                  <div className="flex items-center gap-2.5">
                    {row.state === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0" />
                    ) : (
                      <FileWarning className="w-4 h-4 text-[var(--status-warning)] shrink-0" />
                    )}
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">{row.metric}</div>
                      <div className="text-[length:var(--font-overline)] text-[var(--text-secondary)]">{row.scope}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-data font-semibold text-[var(--text-primary)]">{row.value}</span>
                    <span className="text-[length:var(--font-overline)] px-2 py-0.5 rounded-md bg-[var(--surface-subtle)] border border-[var(--border-control)] text-[var(--text-secondary)] inline-flex items-center gap-1">
                      {row.state === 'ok' ? <ShieldCheck className="w-3 h-3 text-[var(--status-success)]" /> : <Clock className="w-3 h-3 text-[var(--status-warning)]" />}
                      {row.action}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </AnalyticsCard>
        </div>
      </div>
    </motion.div>
  );
};
