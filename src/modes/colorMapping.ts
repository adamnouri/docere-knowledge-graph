import { classifyMasteryStatus } from '../algorithms';
import type {
  CurriculumDomain,
  LegendItem,
  MasteryStatus,
  MasteryThresholdConfig,
  VisualizationMode,
} from '../types';

export const MASTERY_COLORS: Record<MasteryStatus, string> = {
  mastered: '#22c55e',
  developing: '#f59e0b',
  'needs-attention': '#ef4444',
  unknown: '#64748b',
};

export const RELATION_HIGHLIGHT_COLORS = {
  selected: '#f8fafc',
  directPrerequisite: '#38bdf8',
  indirectPrerequisite: '#818cf8',
  directDependent: '#2dd4bf',
  indirectDependent: '#a78bfa',
  bottleneck: '#f97316',
  defaultEdge: '#475569',
  dimmed: '#334155',
} as const;

const FALLBACK_DOMAIN_PALETTE = [
  '#38bdf8',
  '#a78bfa',
  '#34d399',
  '#fbbf24',
  '#f472b6',
  '#60a5fa',
] as const;

export function getMasteryStatusColor(status: MasteryStatus): string {
  return MASTERY_COLORS[status];
}

export function getMasteryColorForScore(
  score: number | null,
  thresholds?: MasteryThresholdConfig,
): string {
  if (score === null || Number.isNaN(score)) {
    return MASTERY_COLORS.unknown;
  }
  return MASTERY_COLORS[classifyMasteryStatus(score, thresholds)];
}

export function getDomainColor(
  domain: CurriculumDomain | undefined,
  fallbackIndex = 0,
): string {
  if (domain && domain.color.trim().length > 0) {
    return domain.color;
  }
  const index = Math.abs(fallbackIndex) % FALLBACK_DOMAIN_PALETTE.length;
  return FALLBACK_DOMAIN_PALETTE[index] ?? '#38bdf8';
}

export function buildCurriculumLegend(
  domains: CurriculumDomain[],
  hasSelection = false,
): LegendItem[] {
  const sortedDomains = [...domains].sort((a, b) => a.order - b.order);
  const domainItems: LegendItem[] = sortedDomains.map((domain, index) => ({
    label: domain.name,
    color: getDomainColor(domain, index),
    description: domain.description,
  }));

  if (!hasSelection) {
    return domainItems;
  }

  return [
    ...domainItems,
    {
      label: 'Direct Prerequisite',
      color: RELATION_HIGHLIGHT_COLORS.directPrerequisite,
      description: 'Immediate foundational concept required by the selected concept',
    },
    {
      label: 'Indirect Prerequisite',
      color: RELATION_HIGHLIGHT_COLORS.indirectPrerequisite,
      description: 'Upstream foundational concept earlier in the dependency chain',
    },
    {
      label: 'Direct Dependent',
      color: RELATION_HIGHLIGHT_COLORS.directDependent,
      description: 'Immediate downstream concept unlocked by the selected concept',
    },
    {
      label: 'Indirect Dependent',
      color: RELATION_HIGHLIGHT_COLORS.indirectDependent,
      description: 'Further downstream concept relying on the selected concept',
    },
  ];
}

export function buildMasteryLegend(thresholds: MasteryThresholdConfig): LegendItem[] {
  const greenMin = Math.round(thresholds.greenMin);
  const amberMin = Math.round(thresholds.amberMin);
  const developingUpper = greenMin - 1;
  const developingRange =
    developingUpper >= amberMin ? `${amberMin}%–${developingUpper}%` : `${amberMin}%`;

  return [
    {
      label: `Mastered (>= ${greenMin}%)`,
      color: MASTERY_COLORS.mastered,
      description: 'Concepts meeting or exceeding the mastery threshold',
    },
    {
      label: `Developing (${developingRange})`,
      color: MASTERY_COLORS.developing,
      description: 'Concepts progressing toward mastery',
    },
    {
      label: `Needs Attention (< ${amberMin}%)`,
      color: MASTERY_COLORS['needs-attention'],
      description: 'Concepts below the developing threshold',
    },
    {
      label: 'Unknown / No Evidence',
      color: MASTERY_COLORS.unknown,
      description: 'Missing or insufficient assessment records (never treated as 0%)',
    },
  ];
}

export function buildInterventionLegend(thresholds: MasteryThresholdConfig): LegendItem[] {
  const amberMin = Math.round(thresholds.amberMin);

  return [
    {
      label: `Target Concept (< ${amberMin}%)`,
      color: MASTERY_COLORS['needs-attention'],
      description: 'Concept currently below the developing threshold',
    },
    {
      label: 'Prerequisite Bottleneck',
      color: RELATION_HIGHLIGHT_COLORS.bottleneck,
      description: 'Upstream prerequisite candidate contributing to downstream gaps',
    },
    {
      label: 'Unknown / Missing Data',
      color: MASTERY_COLORS.unknown,
      description: 'Insufficient assessment evidence; requires verification rather than remediation',
    },
    {
      label: 'De-emphasized / On Track',
      color: RELATION_HIGHLIGHT_COLORS.dimmed,
      description: 'Concepts outside active intervention paths (preserved for context)',
    },
  ];
}

export function buildLegendItems(
  mode: VisualizationMode,
  domains: CurriculumDomain[],
  thresholds: MasteryThresholdConfig,
  hasSelection = false,
): LegendItem[] {
  switch (mode) {
    case 'curriculum':
      return buildCurriculumLegend(domains, hasSelection);
    case 'mastery':
      return buildMasteryLegend(thresholds);
    case 'intervention':
      return buildInterventionLegend(thresholds);
  }
}
