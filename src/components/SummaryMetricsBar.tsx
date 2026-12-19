import { AlertCircle, CheckCircle2, Info, Layers } from 'lucide-react';
import type { GraphSummaryMetrics, MasteryThresholdConfig } from '../types/viewmodel';

export interface SummaryMetricsBarProps {
  summary: GraphSummaryMetrics;
  thresholds: MasteryThresholdConfig;
}

export function SummaryMetricsBar({
  summary,
  thresholds,
}: SummaryMetricsBarProps) {
  const masteryText =
    summary.overallMastery === null
      ? 'Insufficient data'
      : `${Math.round(summary.overallMastery)}%`;

  const masteryAccentClass =
    summary.overallMastery === null
      ? 'text-slate-300'
      : summary.overallMastery >= thresholds.greenMin
        ? 'text-emerald-300'
        : summary.overallMastery >= thresholds.amberMin
          ? 'text-amber-300'
          : 'text-rose-300';

  return (
    <section
      aria-label="Curriculum and mastery summary metrics"
      className="border-b border-slate-800/80 bg-slate-900/60 px-4 py-2 lg:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* KPI strip */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          {/* Overall Mastery */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-700/70 bg-slate-950/70 text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Overall Mastery
              </div>
              <div
                className={`text-sm font-semibold tabular-nums ${masteryAccentClass}`}
              >
                {masteryText}
              </div>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-800 sm:block" aria-hidden="true" />

          {/* Total Concepts */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-700/70 bg-slate-950/70 text-violet-400">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Total Concepts
              </div>
              <div className="flex items-baseline gap-1.5 text-sm font-semibold text-slate-100 tabular-nums">
                <span>{summary.totalConceptCount}</span>
                <span className="text-xs font-normal text-slate-400">
                  ({summary.assessedConceptCount} assessed
                  {summary.unknownDataCount > 0
                    ? ` · ${summary.unknownDataCount} unknown`
                    : ''}
                  )
                </span>
              </div>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-800 sm:block" aria-hidden="true" />

          {/* Concepts Requiring Attention */}
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-md border border-slate-700/70 bg-slate-950/70 ${
                summary.conceptsRequiringAttention > 0
                  ? 'text-rose-400'
                  : 'text-slate-400'
              }`}
            >
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Concepts Requiring Attention
              </div>
              <div
                className={`text-sm font-semibold tabular-nums ${
                  summary.conceptsRequiringAttention > 0
                    ? 'text-rose-300'
                    : 'text-slate-200'
                }`}
              >
                {summary.conceptsRequiringAttention}
                <span className="ml-1.5 text-xs font-normal text-slate-400">
                  (&lt;{thresholds.amberMin}%)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Scope & Synthetic Demonstration Data Notice */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-slate-800 bg-slate-950/75 px-2 py-1 text-[11px] font-medium text-slate-300">
            Scope: <span className="text-slate-100">{summary.scopeLabel}</span>
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-md border border-orange-500/25 bg-orange-500/8 px-2.5 py-1 text-[11px] text-orange-200/90"
            title="All mastery percentages, student names, and learning memories are synthetic demonstration data for academic visualization."
          >
            <Info className="h-3.5 w-3.5 shrink-0 text-orange-400" aria-hidden="true" />
            <span>Synthetic demonstration data</span>
          </span>
        </div>
      </div>
    </section>
  );
}
