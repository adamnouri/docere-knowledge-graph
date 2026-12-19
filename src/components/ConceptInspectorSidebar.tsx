import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Compass,
  Focus,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Sparkles,
  X,
} from 'lucide-react';
import type { ConceptNode, MemoryType } from '../types/graph';
import type {
  MasteryStatus,
  SceneGraphViewModel,
} from '../types/viewmodel';

export interface ConceptInspectorSidebarProps {
  viewModel: SceneGraphViewModel;
  focusOnly: boolean;
  onSelectConcept: (conceptId: string | null) => void;
  onToggleFocusOnly: () => void;
}

function getMasteryBadgeConfig(status: MasteryStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'mastered':
      return {
        label: 'Mastered',
        classes: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
      };
    case 'developing':
      return {
        label: 'Developing',
        classes: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
      };
    case 'needs-attention':
      return {
        label: 'Needs Attention',
        classes: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
      };
    case 'unknown':
      return {
        label: 'Insufficient data / Unknown',
        classes: 'border-slate-600/60 bg-slate-800/80 text-slate-300',
      };
  }
}

function getMemoryBadgeConfig(type: MemoryType): {
  label: string;
  classes: string;
} {
  switch (type) {
    case 'question':
      return {
        label: 'Question',
        classes: 'border-violet-500/35 bg-violet-500/15 text-violet-300',
      };
    case 'misconception':
      return {
        label: 'Misconception',
        classes: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
      };
    case 'assessment':
      return {
        label: 'Assessment',
        classes: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
      };
    case 'observation':
      return {
        label: 'Observation',
        classes: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
      };
  }
}

interface ConceptChipListProps {
  title: string;
  emptyLabel: string;
  concepts: ConceptNode[];
  tone: 'prereq-direct' | 'prereq-indirect' | 'dep-direct' | 'dep-indirect';
  onSelectConcept: (conceptId: string) => void;
}

function ConceptChipList({
  title,
  emptyLabel,
  concepts,
  tone,
  onSelectConcept,
}: ConceptChipListProps) {
  const toneClasses: Record<ConceptChipListProps['tone'], string> = {
    'prereq-direct':
      'border-orange-500/35 bg-orange-500/10 text-orange-200 hover:bg-orange-500/20',
    'prereq-indirect':
      'border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
    'dep-direct':
      'border-violet-500/35 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20',
    'dep-indirect':
      'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700/80',
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-400">{title}</span>
        <span className="text-[10px] font-mono text-slate-500 tabular-nums">
          {concepts.length}
        </span>
      </div>
      {concepts.length === 0 ? (
        <p className="text-xs italic text-slate-500">{emptyLabel}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {concepts.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectConcept(node.id)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-left text-xs font-medium transition-colors ${toneClasses[tone]}`}
            >
              <span>{node.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ConceptInspectorSidebar({
  viewModel,
  focusOnly,
  onSelectConcept,
  onToggleFocusOnly,
}: ConceptInspectorSidebarProps) {
  const { inspection, interventions, nodes, mode } = viewModel;
  const conceptTitleById = new Map(
    nodes.map((node) => [node.concept.id, node.concept.title]),
  );

  if (!inspection) {
    return (
      <aside
        aria-label="Concept Inspector"
        className="flex h-full flex-col overflow-y-auto bg-slate-900/75 p-4 text-slate-200"
      >
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Compass className="h-4 w-4 text-orange-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-100">
            Concept Inspector
          </h2>
        </div>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <p className="text-sm font-medium text-slate-100">
            No concept selected
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Click any concept node in the spatial graph to inspect its synthetic
            mastery estimate, direct and indirect prerequisite dependencies,
            student learning memories, and teacher-reviewable intervention
            hypotheses.
          </p>
        </div>

        {interventions.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-300">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {mode === 'intervention'
                    ? 'Active Intervention Hypotheses'
                    : 'Flagged Concept Hypotheses'}
                </span>
              </h3>
              <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300 tabular-nums">
                {interventions.length}
              </span>
            </div>
            <p className="mb-2.5 text-[11px] text-slate-400">
              Select a flagged concept to inspect ranked prerequisite
              bottlenecks:
            </p>
            <ul className="space-y-2">
              {interventions.slice(0, 5).map((item) => {
                const title =
                  conceptTitleById.get(item.conceptId) ?? item.conceptId;
                return (
                  <li key={item.conceptId}>
                    <button
                      type="button"
                      onClick={() => onSelectConcept(item.conceptId)}
                      className="w-full rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-left transition-colors hover:border-rose-500/40 hover:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {title}
                        </span>
                        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-300 tabular-nums">
                          {item.rankedPrerequisites.length} bottleneck
                          {item.rankedPrerequisites.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                        {item.suggestedAction}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>
    );
  }

  const {
    concept,
    domain,
    masteryScore,
    masteryStatus,
    evidenceCount,
    directPrerequisites,
    indirectPrerequisites,
    directDependents,
    indirectDependents,
    supportingMemories,
    intervention,
  } = inspection;

  const badge = getMasteryBadgeConfig(masteryStatus);
  const isMissingData = masteryScore === null || masteryStatus === 'unknown';

  return (
    <aside
      aria-label="Concept Inspector"
      className="flex h-full flex-col overflow-y-auto bg-slate-900/75 text-slate-200"
    >
      {/* Selected Concept Header */}
      <div className="border-b border-slate-800 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-slate-200"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: domain.color }}
                  aria-hidden="true"
                />
                {domain.name}
              </span>
              {concept.difficultyTier !== undefined && (
                <span className="rounded-full border border-slate-700/80 bg-slate-950/75 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                  Tier {concept.difficultyTier}
                </span>
              )}
            </div>
            <h2 className="mt-2 text-base font-semibold leading-snug text-slate-50">
              {concept.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onSelectConcept(null)}
            aria-label="Clear concept selection"
            className="shrink-0 rounded-lg border border-slate-700/80 bg-slate-950/70 p-1.5 text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {concept.description}
        </p>
      </div>

      <div className="space-y-4 p-4">
        {/* Mastery Estimate & Evidence Count */}
        <section
          aria-label="Mastery estimate"
          className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Mastery Estimate
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${badge.classes}`}
            >
              {badge.label}
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            {isMissingData ? (
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-300">
                <HelpCircle className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Insufficient data / Unknown</span>
              </div>
            ) : (
              <div className="text-2xl font-semibold text-slate-50 tabular-nums">
                {Math.round(masteryScore)}%
              </div>
            )}
            <span className="text-xs text-slate-400 tabular-nums">
              {evidenceCount} evidence record{evidenceCount === 1 ? '' : 's'}
            </span>
          </div>

          <p className="mt-2 text-[11px] text-slate-400">
            Synthetic demo estimate ({viewModel.summary.scopeLabel}).
            {isMissingData
              ? ' Missing assessments remain Unknown and are never coerced to 0%.'
              : ''}
          </p>
        </section>

        {/* Suggested Instructional Intervention */}
        {intervention && (
          <section
            aria-label="Suggested Instructional Intervention"
            className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-200">
                <Lightbulb className="h-4 w-4 text-rose-400" aria-hidden="true" />
                <span>Suggested Instructional Intervention</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/35 bg-orange-500/10 px-2 py-0.5 text-[10px] font-medium text-orange-200">
                <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                Hypothesis
              </span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-100">
              {intervention.suggestedAction}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
              {intervention.hypothesisNote}
            </p>

            {/* Ranked Prerequisite Bottlenecks */}
            <div className="mt-3">
              <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-rose-300/90">
                Ranked Prerequisite Bottlenecks
              </div>
              {intervention.rankedPrerequisites.length === 0 ? (
                <p className="text-xs italic text-slate-400">
                  No upstream prerequisite bottlenecks identified; review direct
                  concept evidence.
                </p>
              ) : (
                <ol className="space-y-2">
                  {intervention.rankedPrerequisites.map((bottleneck, idx) => (
                    <li key={bottleneck.conceptId}>
                      <button
                        type="button"
                        onClick={() => onSelectConcept(bottleneck.conceptId)}
                        className="w-full rounded-lg border border-slate-800/90 bg-slate-950/75 p-2.5 text-left transition-colors hover:border-rose-500/45 hover:bg-slate-900"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100">
                            #{idx + 1} {bottleneck.conceptTitle}
                          </span>
                          <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-mono text-rose-300 tabular-nums">
                            {bottleneck.masteryScore === null
                              ? 'Insufficient data'
                              : `${Math.round(bottleneck.masteryScore)}%`}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-slate-400 tabular-nums">
                          <span>Depth: {bottleneck.depthFromTarget}</span>
                          <span>
                            Downstream: {bottleneck.affectedDownstreamCount}
                          </span>
                          <span>
                            Priority: {bottleneck.priorityScore.toFixed(1)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-300">
                          {bottleneck.rationale}
                        </p>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleFocusOnly}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-100 transition-colors hover:bg-violet-500/25"
            >
              <Focus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {focusOnly ? 'Show full curriculum' : 'Focus dependencies'}
              </span>
            </button>
          </section>
        )}

        {/* Prerequisite & Dependent Chains */}
        <section
          aria-label="Prerequisites and dependents"
          className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-3"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            <ArrowUpRight className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
            <span>Prerequisites (Foundations)</span>
          </div>

          <ConceptChipList
            title="Direct Prerequisites"
            emptyLabel="Foundational concept — no direct prerequisites."
            concepts={directPrerequisites}
            tone="prereq-direct"
            onSelectConcept={onSelectConcept}
          />

          <ConceptChipList
            title="Indirect Prerequisites"
            emptyLabel="No indirect prerequisites."
            concepts={indirectPrerequisites}
            tone="prereq-indirect"
            onSelectConcept={onSelectConcept}
          />

          <div className="border-t border-slate-800/80 pt-3 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            <ArrowDownRight className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            <span>Dependents (Unlocked Next)</span>
          </div>

          <ConceptChipList
            title="Direct Dependents"
            emptyLabel="Capstone concept — no direct dependents."
            concepts={directDependents}
            tone="dep-direct"
            onSelectConcept={onSelectConcept}
          />

          <ConceptChipList
            title="Indirect Dependents"
            emptyLabel="No indirect dependents."
            concepts={indirectDependents}
            tone="dep-indirect"
            onSelectConcept={onSelectConcept}
          />
        </section>

        {/* Supporting Learning Memories / Questions */}
        <section
          aria-label="Supporting learning memories"
          className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              <MessageSquare className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Supporting Learning Memories</span>
            </div>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {supportingMemories.length}
            </span>
          </div>

          {supportingMemories.length === 0 ? (
            <p className="text-xs italic text-slate-500">
              No synthetic learning memories or questions recorded for this
              selection.
            </p>
          ) : (
            <ul className="space-y-2">
              {supportingMemories.map(({ memory, studentName }) => {
                const memBadge = getMemoryBadgeConfig(memory.memoryType);
                return (
                  <li
                    key={memory.id}
                    className="rounded-lg border border-slate-800/80 bg-slate-900/75 p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${memBadge.classes}`}
                      >
                        {memBadge.label}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {studentName}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                      “{memory.content}”
                    </p>
                    <div className="mt-1 text-[10px] text-slate-500 tabular-nums">
                      {memory.createdAt}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
}
