import type {
  GraphDataset,
  Intervention,
  RankedBottleneck,
} from '../types/graph';
import {
  DEFAULT_MASTERY_THRESHOLDS,
  type MasteryThresholdConfig,
} from '../types/viewmodel';
import { classifyMasteryStatus, computeConceptMastery } from './mastery';
import { getDependentTraversal, getPrerequisiteDepthMap } from './traversal';

function buildBottleneckRationale(
  masteryScore: number | null,
  depthFromTarget: number,
  affectedDownstreamCount: number,
  thresholds: MasteryThresholdConfig,
): string {
  const masteryPart =
    masteryScore === null
      ? 'unknown mastery (insufficient evidence)'
      : masteryScore < thresholds.amberMin
        ? `${Math.round(masteryScore)}% mastery (below ${thresholds.amberMin}% threshold)`
        : masteryScore < thresholds.greenMin
          ? `${Math.round(masteryScore)}% mastery (developing)`
          : `${Math.round(masteryScore)}% mastery (stable)`;

  const hopLabel =
    depthFromTarget === 1
      ? 'direct prerequisite'
      : `${depthFromTarget} hops upstream`;

  return `${masteryPart}; ${hopLabel}; ${affectedDownstreamCount} downstream concept${affectedDownstreamCount === 1 ? '' : 's'} impacted`;
}

function scoreBottleneckPriority(
  masteryScore: number | null,
  depthFromTarget: number,
  affectedDownstreamCount: number,
  thresholds: MasteryThresholdConfig,
): number {
  let masteryDeficit: number;
  if (masteryScore === null) {
    masteryDeficit = 25;
  } else if (masteryScore < thresholds.amberMin) {
    masteryDeficit = (100 - masteryScore) + 50;
  } else if (masteryScore < thresholds.greenMin) {
    masteryDeficit = (100 - masteryScore) * 0.8 + 15;
  } else {
    masteryDeficit = (100 - masteryScore) * 0.3;
  }

  const proximityBonus = 20 / Math.max(1, depthFromTarget);
  const downstreamBonus = Math.min(affectedDownstreamCount, 12) * 2;

  return Math.round((masteryDeficit + proximityBonus + downstreamBonus) * 10) / 10;
}

/**
 * Computes ranked, teacher-reviewable intervention hypotheses for concepts below `amberMin`.
 * Missing mastery (`null` / `unknown`) is never treated as below-threshold failure.
 */
export function computeInterventions(
  dataset: GraphDataset,
  classroomId: string,
  studentId: string | null,
  thresholds: MasteryThresholdConfig = DEFAULT_MASTERY_THRESHOLDS,
): Intervention[] {
  const studentsInClassroom = dataset.students.filter(
    (s) => s.classroomId === classroomId,
  );
  const studentIdsInClassroom = studentsInClassroom.map((s) => s.id);
  const classroomStudentSet = new Set(studentIdsInClassroom);

  if (studentId !== null && !classroomStudentSet.has(studentId)) {
    return [];
  }

  const conceptById = new Map(dataset.concepts.map((c) => [c.id, c]));
  const downstreamCountByConcept = new Map<string, number>();
  for (const concept of dataset.concepts) {
    const dependents = getDependentTraversal(concept.id, dataset.edges);
    downstreamCountByConcept.set(
      concept.id,
      dependents.direct.length + dependents.indirect.length,
    );
  }

  // Index individual student scores for quick affected-student and evidence filtering.
  const scoreByStudentConcept = new Map<string, number | null>();
  for (const record of dataset.masteryRecords) {
    if (classroomStudentSet.has(record.studentId)) {
      scoreByStudentConcept.set(
        `${record.studentId}::${record.conceptId}`,
        record.masteryScore,
      );
    }
  }

  const results: Array<{ intervention: Intervention; targetScore: number }> = [];

  for (const concept of dataset.concepts) {
    const { score } = computeConceptMastery(
      concept.id,
      dataset.masteryRecords,
      studentId,
      studentIdsInClassroom,
    );
    const status = classifyMasteryStatus(score, thresholds);

    if (status !== 'needs-attention' || score === null) {
      continue;
    }

    const prereqDepths = getPrerequisiteDepthMap(concept.id, dataset.edges);
    const rankedPrerequisites: RankedBottleneck[] = [];

    for (const [prereqId, depthFromTarget] of prereqDepths.entries()) {
      const prereqConcept = conceptById.get(prereqId);
      if (prereqConcept === undefined) continue;

      const prereqMastery = computeConceptMastery(
        prereqId,
        dataset.masteryRecords,
        studentId,
        studentIdsInClassroom,
      );
      const affectedDownstreamCount =
        downstreamCountByConcept.get(prereqId) ?? 0;
      const priorityScore = scoreBottleneckPriority(
        prereqMastery.score,
        depthFromTarget,
        affectedDownstreamCount,
        thresholds,
      );

      rankedPrerequisites.push({
        conceptId: prereqId,
        conceptTitle: prereqConcept.title,
        masteryScore: prereqMastery.score,
        depthFromTarget,
        affectedDownstreamCount,
        priorityScore,
        rationale: buildBottleneckRationale(
          prereqMastery.score,
          depthFromTarget,
          affectedDownstreamCount,
          thresholds,
        ),
      });
    }

    rankedPrerequisites.sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) {
        return b.priorityScore - a.priorityScore;
      }
      if (a.depthFromTarget !== b.depthFromTarget) {
        return a.depthFromTarget - b.depthFromTarget;
      }
      return a.conceptId.localeCompare(b.conceptId);
    });

    const prerequisiteIds = rankedPrerequisites.map((item) => item.conceptId);
    const prereqSet = new Set(prerequisiteIds);

    const affectedStudentIds =
      studentId !== null
        ? [studentId]
        : studentIdsInClassroom.filter((sid) => {
            const studentScore = scoreByStudentConcept.get(
              `${sid}::${concept.id}`,
            );
            return (
              studentScore !== undefined &&
              studentScore !== null &&
              studentScore < thresholds.amberMin
            );
          });

    const affectedStudentSet = new Set(affectedStudentIds);

    const supportingEvidenceIds = dataset.learningMemories
      .filter((memory) => {
        if (
          memory.conceptId !== concept.id &&
          !prereqSet.has(memory.conceptId)
        ) {
          return false;
        }
        if (studentId !== null) {
          return memory.studentId === studentId;
        }
        if (!classroomStudentSet.has(memory.studentId)) {
          return false;
        }
        if (affectedStudentSet.has(memory.studentId)) {
          return true;
        }
        const memScore = scoreByStudentConcept.get(
          `${memory.studentId}::${memory.conceptId}`,
        );
        return (
          memory.memoryType === 'misconception' ||
          memory.memoryType === 'question' ||
          (memScore !== undefined &&
            memScore !== null &&
            memScore < thresholds.amberMin)
        );
      })
      .map((memory) => memory.id);

    const topBottleneck = rankedPrerequisites[0];
    let suggestedAction: string;
    let hypothesisNote: string;

    if (
      topBottleneck !== undefined &&
      topBottleneck.masteryScore !== null &&
      topBottleneck.masteryScore < thresholds.amberMin
    ) {
      suggestedAction = `Consider reviewing ${topBottleneck.conceptTitle} (${Math.round(topBottleneck.masteryScore)}% mastery) before reassessing ${concept.title} (${Math.round(score)}% mastery).`;
      hypothesisNote = `Hypothesis for teacher review: Gaps in ${topBottleneck.conceptTitle} (${Math.round(topBottleneck.masteryScore)}%) may be contributing to difficulty with ${concept.title} (${Math.round(score)}%), impacting ${topBottleneck.affectedDownstreamCount} downstream concept(s). Confirm with a targeted formative check.`;
    } else if (
      topBottleneck !== undefined &&
      topBottleneck.masteryScore !== null &&
      topBottleneck.masteryScore < thresholds.greenMin
    ) {
      suggestedAction = `Consider reinforcing ${topBottleneck.conceptTitle} (${Math.round(topBottleneck.masteryScore)}% developing) alongside guided practice on ${concept.title} (${Math.round(score)}% mastery).`;
      hypothesisNote = `Hypothesis for teacher review: Developing fluency in ${topBottleneck.conceptTitle} may partially contribute to struggles in ${concept.title}. Review prerequisite transfer before retesting.`;
    } else if (
      topBottleneck !== undefined &&
      topBottleneck.masteryScore === null
    ) {
      suggestedAction = `Gather diagnostic evidence on prerequisite ${topBottleneck.conceptTitle} (unknown mastery) and scaffold ${concept.title} (${Math.round(score)}% mastery).`;
      hypothesisNote = `Hypothesis for teacher review: Prerequisite ${topBottleneck.conceptTitle} currently lacks sufficient assessment data; unverified gaps there could affect ${concept.title}.`;
    } else {
      suggestedAction = `Consider targeted guided practice and a diagnostic check on ${concept.title} (${Math.round(score)}% mastery).`;
      hypothesisNote = `Hypothesis for teacher review: Upstream prerequisites appear stable; low mastery in ${concept.title} may stem from concept-specific misconceptions (${supportingEvidenceIds.length} supporting learning memor${supportingEvidenceIds.length === 1 ? 'y' : 'ies'}).`;
    }

    results.push({
      intervention: {
        conceptId: concept.id,
        affectedStudentIds,
        prerequisiteIds,
        supportingEvidenceIds,
        suggestedAction,
        hypothesisNote,
        rankedPrerequisites,
      },
      targetScore: score,
    });
  }

  results.sort((a, b) => {
    if (a.targetScore !== b.targetScore) {
      return a.targetScore - b.targetScore;
    }
    const aTop = a.intervention.rankedPrerequisites[0]?.priorityScore ?? 0;
    const bTop = b.intervention.rankedPrerequisites[0]?.priorityScore ?? 0;
    if (bTop !== aTop) {
      return bTop - aTop;
    }
    return a.intervention.conceptId.localeCompare(b.intervention.conceptId);
  });

  return results.map((item) => item.intervention);
}
