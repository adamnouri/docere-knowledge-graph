import type { ConceptNode, MasteryRecord } from '../types/graph';
import {
  DEFAULT_MASTERY_THRESHOLDS,
  type GraphSummaryMetrics,
  type MasteryStatus,
  type MasteryThresholdConfig,
} from '../types/viewmodel';

export interface ConceptMasteryResult {
  score: number | null;
  evidenceCount: number;
}

/**
 * Classifies a mastery score into a status band without coercing missing (`null`) scores to zero.
 */
export function classifyMasteryStatus(
  score: number | null,
  thresholds: MasteryThresholdConfig = DEFAULT_MASTERY_THRESHOLDS,
): MasteryStatus {
  if (score === null || !Number.isFinite(score)) {
    return 'unknown';
  }
  if (score >= thresholds.greenMin) {
    return 'mastered';
  }
  if (score >= thresholds.amberMin) {
    return 'developing';
  }
  return 'needs-attention';
}

/**
 * Computes mastery score and evidence count for a concept in either single-student or classroom scope.
 * Missing (`null` or omitted) records remain `null` and are excluded from classroom averages.
 */
export function computeConceptMastery(
  conceptId: string,
  records: MasteryRecord[],
  studentId: string | null,
  studentIdsInClassroom: string[],
): ConceptMasteryResult {
  const classroomSet = studentId === null ? new Set(studentIdsInClassroom) : null;

  let scoreSum = 0;
  let scoreCount = 0;
  let evidenceCount = 0;

  for (const record of records) {
    if (record.conceptId !== conceptId) continue;

    if (studentId !== null) {
      if (record.studentId !== studentId) continue;
    } else if (classroomSet !== null && !classroomSet.has(record.studentId)) {
      continue;
    }

    evidenceCount += record.evidenceCount;
    if (record.masteryScore !== null && Number.isFinite(record.masteryScore)) {
      scoreSum += record.masteryScore;
      scoreCount++;
    }
  }

  return {
    score: scoreCount > 0 ? scoreSum / scoreCount : null,
    evidenceCount,
  };
}

/**
 * Computes classroom or individual summary metrics across all curriculum concepts.
 */
export function computeSummaryMetrics(
  concepts: ConceptNode[],
  records: MasteryRecord[],
  studentId: string | null,
  studentIdsInClassroom: string[],
  scopeLabel: string,
  thresholds: MasteryThresholdConfig = DEFAULT_MASTERY_THRESHOLDS,
): GraphSummaryMetrics {
  let assessedScoreSum = 0;
  let assessedConceptCount = 0;
  let conceptsRequiringAttention = 0;
  let unknownDataCount = 0;

  for (const concept of concepts) {
    const { score } = computeConceptMastery(
      concept.id,
      records,
      studentId,
      studentIdsInClassroom,
    );
    const status = classifyMasteryStatus(score, thresholds);

    if (status === 'unknown' || score === null) {
      unknownDataCount++;
    } else {
      assessedConceptCount++;
      assessedScoreSum += score;
      if (status === 'needs-attention') {
        conceptsRequiringAttention++;
      }
    }
  }

  return {
    overallMastery:
      assessedConceptCount > 0 ? assessedScoreSum / assessedConceptCount : null,
    assessedConceptCount,
    totalConceptCount: concepts.length,
    conceptsRequiringAttention,
    unknownDataCount,
    scopeLabel,
  };
}
