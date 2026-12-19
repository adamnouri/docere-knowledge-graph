import { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import type { GraphValidationIssue } from '../types/graph';

export interface ValidationBannerProps {
  validationIssues: GraphValidationIssue[];
}

export function ValidationBanner({ validationIssues }: ValidationBannerProps) {
  const [expanded, setExpanded] = useState(false);

  if (validationIssues.length === 0) {
    return null;
  }

  const errorCount = validationIssues.filter(
    (issue) => issue.severity === 'error',
  ).length;
  const warningCount = validationIssues.length - errorCount;
  const hasErrors = errorCount > 0;

  return (
    <div
      role={hasErrors ? 'alert' : 'status'}
      aria-live="polite"
      className={`border-b px-4 py-2 text-xs lg:px-5 ${
        hasErrors
          ? 'border-rose-500/35 bg-rose-950/35 text-rose-200'
          : 'border-amber-500/35 bg-amber-950/30 text-amber-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle
            className={`h-3.5 w-3.5 shrink-0 ${
              hasErrors ? 'text-rose-400' : 'text-amber-400'
            }`}
            aria-hidden="true"
          />
          <span className="font-medium">
            Graph dataset validation:{' '}
            {errorCount > 0
              ? `${errorCount} error${errorCount === 1 ? '' : 's'}`
              : ''}
            {errorCount > 0 && warningCount > 0 ? ', ' : ''}
            {warningCount > 0
              ? `${warningCount} warning${warningCount === 1 ? '' : 's'}`
              : ''}
          </span>
          <span className="hidden text-slate-300 sm:inline">
            — {validationIssues[0]?.message}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 rounded-md border border-current/25 px-2 py-0.5 text-[11px] font-medium transition-colors hover:bg-white/5"
        >
          <span>{expanded ? 'Hide details' : 'View details'}</span>
          {expanded ? (
            <ChevronUp className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3 w-3" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <ul className="mt-2 space-y-1 border-t border-current/15 pt-2 text-[11px] text-slate-200">
          {validationIssues.map((issue, idx) => (
            <li key={`${issue.code}-${idx}`} className="flex flex-wrap gap-2">
              <span className="rounded bg-slate-950/60 px-1.5 py-0.5 font-mono text-[10px] uppercase">
                {issue.code}
              </span>
              <span>{issue.message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
