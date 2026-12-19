import { describe, expect, it } from 'vitest';
import { SYNTHETIC_DATASET } from '../src/data';
import { getDependentTraversal, getPrerequisiteTraversal } from '../src/algorithms';
import { buildSceneGraphViewModel } from '../src/modes';
import { DEFAULT_MASTERY_THRESHOLDS } from '../src/types';

function getPrimaryClassroomId(): string {
  const classroom = SYNTHETIC_DATASET.classrooms[0];
  if (!classroom) throw new Error('Expected at least one classroom in SYNTHETIC_DATASET');
  return classroom.id;
}

function findConceptWithBothSides(): string {
  const candidate = SYNTHETIC_DATASET.concepts.find((concept) => {
    const prereqs = getPrerequisiteTraversal(concept.id, SYNTHETIC_DATASET.edges);
    const deps = getDependentTraversal(concept.id, SYNTHETIC_DATASET.edges);
    return prereqs.direct.length > 0 && deps.direct.length > 0;
  });
  if (!candidate) {
    throw new Error('Expected at least one concept with both prerequisites and dependents');
  }
  return candidate.id;
}

describe('buildSceneGraphViewModel - Curriculum Mode', () => {
  it('colors nodes by domain and highlights direct/indirect prerequisites and dependents on selection', () => {
    const classroomId = getPrimaryClassroomId();
    const unselectedVm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId,
      studentId: null,
      mode: 'curriculum',
      selectedConceptId: null,
      thresholds: DEFAULT_MASTERY_THRESHOLDS,
    });

    expect(unselectedVm.mode).toBe('curriculum');
    expect(unselectedVm.nodes).toHaveLength(SYNTHETIC_DATASET.concepts.length);
    expect(unselectedVm.edges).toHaveLength(SYNTHETIC_DATASET.edges.length);
    expect(unselectedVm.inspection).toBeNull();
    expect(unselectedVm.legend.length).toBeGreaterThanOrEqual(SYNTHETIC_DATASET.domains.length);

    for (const node of unselectedVm.nodes) {
      expect(node.color).toBe(node.domain.color);
      expect(node.dimmed).toBe(false);
    }

    const selectedConceptId = findConceptWithBothSides();
    const prereqs = getPrerequisiteTraversal(selectedConceptId, SYNTHETIC_DATASET.edges);
    const deps = getDependentTraversal(selectedConceptId, SYNTHETIC_DATASET.edges);

    const selectedVm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId,
      studentId: null,
      mode: 'curriculum',
      selectedConceptId,
      thresholds: DEFAULT_MASTERY_THRESHOLDS,
      focusOnly: false,
    });

    const nodeById = new Map(selectedVm.nodes.map((n) => [n.concept.id, n]));
    const selectedNode = nodeById.get(selectedConceptId);
    expect(selectedNode?.role).toBe('selected');
    expect(selectedNode?.highlighted).toBe(true);

    for (const id of prereqs.direct) {
      expect(nodeById.get(id)?.role).toBe('direct-prerequisite');
      expect(nodeById.get(id)?.highlighted).toBe(true);
    }
    for (const id of prereqs.indirect) {
      expect(nodeById.get(id)?.role).toBe('indirect-prerequisite');
      expect(nodeById.get(id)?.highlighted).toBe(true);
    }
    for (const id of deps.direct) {
      expect(nodeById.get(id)?.role).toBe('direct-dependent');
      expect(nodeById.get(id)?.highlighted).toBe(true);
    }
    for (const id of deps.indirect) {
      expect(nodeById.get(id)?.role).toBe('indirect-dependent');
      expect(nodeById.get(id)?.highlighted).toBe(true);
    }

    const relatedIds = new Set([
      selectedConceptId,
      ...prereqs.direct,
      ...prereqs.indirect,
      ...deps.direct,
      ...deps.indirect,
    ]);
    for (const node of selectedVm.nodes) {
      if (!relatedIds.has(node.concept.id)) {
        expect(node.dimmed).toBe(true);
      }
    }

    expect(selectedVm.inspection).not.toBeNull();
    expect(selectedVm.inspection?.concept.id).toBe(selectedConceptId);
    expect(selectedVm.inspection?.directPrerequisites.map((c) => c.id)).toEqual(
      expect.arrayContaining(prereqs.direct),
    );
    expect(selectedVm.inspection?.directDependents.map((c) => c.id)).toEqual(
      expect.arrayContaining(deps.direct),
    );

    const focusVm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId,
      studentId: null,
      mode: 'curriculum',
      selectedConceptId,
      thresholds: DEFAULT_MASTERY_THRESHOLDS,
      focusOnly: true,
    });
    expect(focusVm.focusNodeIds.length).toBeGreaterThanOrEqual(relatedIds.size);
    for (const id of relatedIds) {
      expect(focusVm.focusNodeIds).toContain(id);
    }
  });
});

describe('buildSceneGraphViewModel - Mastery Mode', () => {
  it('switches cleanly between classroom aggregate and individual student scope', () => {
    const classroomId = getPrimaryClassroomId();
    const studentsInClassroom = SYNTHETIC_DATASET.students.filter(
      (s) => s.classroomId === classroomId,
    );
    expect(studentsInClassroom.length).toBeGreaterThanOrEqual(2);
    const studentA = studentsInClassroom[0];
    const studentB = studentsInClassroom[1];
    if (!studentA || !studentB) throw new Error('Expected at least 2 students in classroom');

    const selectedConceptId = findConceptWithBothSides();

    const classroomVm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId,
      studentId: null,
      mode: 'mastery',
      selectedConceptId,
      thresholds: DEFAULT_MASTERY_THRESHOLDS,
    });

    const studentAVm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId,
      studentId: studentA.id,
      mode: 'mastery',
      selectedConceptId,
      thresholds: DEFAULT_MASTERY_THRESHOLDS,
    });

    const studentBVm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId,
      studentId: studentB.id,
      mode: 'mastery',
      selectedConceptId,
      thresholds: DEFAULT_MASTERY_THRESHOLDS,
    });

    expect(classroomVm.selectedStudent).toBeNull();
    expect(studentAVm.selectedStudent?.id).toBe(studentA.id);
    expect(studentBVm.selectedStudent?.id).toBe(studentB.id);
    expect(classroomVm.summary.scopeLabel).not.toBe(studentAVm.summary.scopeLabel);

    const scoresA = studentAVm.nodes.map((n) => n.masteryScore);
    const scoresB = studentBVm.nodes.map((n) => n.masteryScore);
    expect(scoresA).not.toEqual(scoresB);
  });

  it('respects configurable mastery thresholds across nodes and summary metrics', () => {
    const classroomId = getPrimaryClassroomId();
    const studentsInClassroom = SYNTHETIC_DATASET.students.filter(
      (s) => s.classroomId === classroomId,
    );
    const student = studentsInClassroom[0];
    if (!student) throw new Error('Expected student in classroom');

    const strictVm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId,
      studentId: student.id,
      mode: 'mastery',
      selectedConceptId: null,
      thresholds: { greenMin: 95, amberMin: 80 },
    });

    const lenientVm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId,
      studentId: student.id,
      mode: 'mastery',
      selectedConceptId: null,
      thresholds: { greenMin: 70, amberMin: 40 },
    });

    expect(strictVm.summary.conceptsRequiringAttention).toBeGreaterThanOrEqual(
      lenientVm.summary.conceptsRequiringAttention,
    );

    const midScoreNodeStrict = strictVm.nodes.find(
      (n) => n.masteryScore !== null && n.masteryScore >= 70 && n.masteryScore < 80,
    );
    if (midScoreNodeStrict) {
      const lenientMatch = lenientVm.nodes.find(
        (n) => n.concept.id === midScoreNodeStrict.concept.id,
      );
      expect(midScoreNodeStrict.masteryStatus).toBe('needs-attention');
      expect(lenientMatch?.masteryStatus).toBe('mastered');
      expect(midScoreNodeStrict.color).not.toBe(lenientMatch?.color);
    }
  });

  it('keeps null or missing mastery records as unknown, never coercing to 0%', () => {
    const recordMap = new Map(
      SYNTHETIC_DATASET.masteryRecords.map((r) => [`${r.studentId}::${r.conceptId}`, r]),
    );

    const studentWithMissing = SYNTHETIC_DATASET.students.find((student) =>
      SYNTHETIC_DATASET.concepts.some((concept) => {
        const rec = recordMap.get(`${student.id}::${concept.id}`);
        return !rec || rec.masteryScore === null;
      }),
    );

    expect(studentWithMissing).toBeDefined();
    if (!studentWithMissing) throw new Error('Expected a student with missing/null mastery data');

    const missingConcept = SYNTHETIC_DATASET.concepts.find((concept) => {
      const rec = recordMap.get(`${studentWithMissing.id}::${concept.id}`);
      return !rec || rec.masteryScore === null;
    });
    expect(missingConcept).toBeDefined();
    if (!missingConcept) throw new Error('Expected a concept with missing/null mastery data');

    const vm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId: studentWithMissing.classroomId,
      studentId: studentWithMissing.id,
      mode: 'mastery',
      selectedConceptId: missingConcept.id,
      thresholds: DEFAULT_MASTERY_THRESHOLDS,
    });

    const node = vm.nodes.find((n) => n.concept.id === missingConcept.id);
    expect(node).toBeDefined();
    expect(node?.masteryScore).toBeNull();
    expect(node?.masteryStatus).toBe('unknown');
    expect(node?.hasMissingData).toBe(true);
    expect(vm.summary.unknownDataCount).toBeGreaterThanOrEqual(1);
    expect(vm.inspection?.masteryScore).toBeNull();
    expect(vm.inspection?.masteryStatus).toBe('unknown');
  });
});

describe('buildSceneGraphViewModel - Intervention Mode', () => {
  it('highlights below-threshold nodes, traverses prerequisites, ranks bottlenecks, and preserves unrelated nodes', () => {
    const strugglingRecord = SYNTHETIC_DATASET.masteryRecords.find(
      (r) => r.masteryScore !== null && r.masteryScore < DEFAULT_MASTERY_THRESHOLDS.amberMin,
    );
    expect(strugglingRecord).toBeDefined();
    if (!strugglingRecord) throw new Error('Expected at least one below-threshold record');

    const student = SYNTHETIC_DATASET.students.find((s) => s.id === strugglingRecord.studentId);
    expect(student).toBeDefined();
    if (!student) throw new Error('Expected student for struggling record');

    const vm = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId: student.classroomId,
      studentId: student.id,
      mode: 'intervention',
      selectedConceptId: strugglingRecord.conceptId,
      thresholds: DEFAULT_MASTERY_THRESHOLDS,
    });

    expect(vm.nodes).toHaveLength(SYNTHETIC_DATASET.concepts.length);
    expect(vm.interventions.length).toBeGreaterThan(0);

    const targetIntervention = vm.interventions.find(
      (i) => i.conceptId === strugglingRecord.conceptId,
    );
    expect(targetIntervention).toBeDefined();
    if (targetIntervention) {
      expect(targetIntervention.suggestedAction.length).toBeGreaterThan(0);
      expect(targetIntervention.hypothesisNote.length).toBeGreaterThan(0);

      for (let i = 1; i < targetIntervention.rankedPrerequisites.length; i += 1) {
        const prev = targetIntervention.rankedPrerequisites[i - 1];
        const curr = targetIntervention.rankedPrerequisites[i];
        if (prev && curr) {
          expect(prev.priorityScore).toBeGreaterThanOrEqual(curr.priorityScore);
        }
      }
    }

    const highlightedIds = new Set(
      vm.nodes.filter((n) => n.highlighted || !n.dimmed).map((n) => n.concept.id),
    );
    expect(highlightedIds.has(strugglingRecord.conceptId)).toBe(true);

    const deemphasizedNodes = vm.nodes.filter(
      (n) => n.dimmed || n.role === 'deemphasized',
    );
    expect(deemphasizedNodes.length).toBeGreaterThan(0);

    expect(vm.inspection).not.toBeNull();
    expect(vm.inspection?.intervention).not.toBeNull();
  });
});
