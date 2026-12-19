import { describe, expect, it } from 'vitest';
import {
  SYNTHETIC_DATASET,
  SyntheticGraphDataProvider,
  defaultGraphDataProvider,
} from '../src/data';
import {
  classifyMasteryStatus,
  computeConceptMastery,
  computeLayoutPositions,
  computeSummaryMetrics,
  getDependentTraversal,
  getPrerequisiteTraversal,
  validateGraphDataset,
} from '../src/algorithms';
import type { ConceptEdge, GraphDataset } from '../src/types';

function cloneDataset(dataset: GraphDataset): GraphDataset {
  return {
    classrooms: dataset.classrooms.map((c) => ({ ...c })),
    domains: dataset.domains.map((d) => ({ ...d })),
    concepts: dataset.concepts.map((c) => ({ ...c })),
    edges: dataset.edges.map((e) => ({ ...e })),
    students: dataset.students.map((s) => ({ ...s })),
    masteryRecords: dataset.masteryRecords.map((r) => ({ ...r })),
    learningMemories: dataset.learningMemories.map((m) => ({ ...m })),
  };
}

function hasPrerequisiteCycle(edges: ConceptEdge[]): boolean {
  const adj = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.relationshipType !== 'prerequisite') continue;
    const list = adj.get(edge.sourceId) ?? [];
    list.push(edge.targetId);
    adj.set(edge.sourceId, list);
  }

  const state = new Map<string, 'visiting' | 'visited'>();
  const visit = (nodeId: string): boolean => {
    const current = state.get(nodeId);
    if (current === 'visiting') return true;
    if (current === 'visited') return false;
    state.set(nodeId, 'visiting');
    for (const next of adj.get(nodeId) ?? []) {
      if (visit(next)) return true;
    }
    state.set(nodeId, 'visited');
    return false;
  };

  for (const nodeId of adj.keys()) {
    if (visit(nodeId)) return true;
  }
  return false;
}

describe('SYNTHETIC_DATASET integrity and GraphDataProvider', () => {
  it('meets minimum synthetic dataset scale and relational integrity', () => {
    expect(SYNTHETIC_DATASET.concepts.length).toBeGreaterThanOrEqual(15);
    expect(SYNTHETIC_DATASET.edges.length).toBeGreaterThanOrEqual(20);
    expect(SYNTHETIC_DATASET.domains.length).toBeGreaterThanOrEqual(4);
    expect(SYNTHETIC_DATASET.students.length).toBeGreaterThanOrEqual(6);
    expect(SYNTHETIC_DATASET.classrooms.length).toBeGreaterThanOrEqual(1);
    expect(SYNTHETIC_DATASET.masteryRecords.length).toBeGreaterThan(0);
    expect(SYNTHETIC_DATASET.learningMemories.length).toBeGreaterThan(0);

    const domainIds = new Set(SYNTHETIC_DATASET.domains.map((d) => d.id));
    const conceptIds = new Set(SYNTHETIC_DATASET.concepts.map((c) => c.id));
    const classroomIds = new Set(SYNTHETIC_DATASET.classrooms.map((c) => c.id));
    const studentIds = new Set(SYNTHETIC_DATASET.students.map((s) => s.id));

    for (const concept of SYNTHETIC_DATASET.concepts) {
      expect(domainIds.has(concept.domainId)).toBe(true);
    }
    for (const edge of SYNTHETIC_DATASET.edges) {
      expect(conceptIds.has(edge.sourceId)).toBe(true);
      expect(conceptIds.has(edge.targetId)).toBe(true);
    }
    for (const student of SYNTHETIC_DATASET.students) {
      expect(classroomIds.has(student.classroomId)).toBe(true);
    }
    for (const record of SYNTHETIC_DATASET.masteryRecords) {
      expect(studentIds.has(record.studentId)).toBe(true);
      expect(conceptIds.has(record.conceptId)).toBe(true);
    }
    for (const memory of SYNTHETIC_DATASET.learningMemories) {
      expect(studentIds.has(memory.studentId)).toBe(true);
      expect(conceptIds.has(memory.conceptId)).toBe(true);
    }
  });

  it('includes explicit null and omitted mastery data to represent unknown mastery', () => {
    const hasExplicitNullScore = SYNTHETIC_DATASET.masteryRecords.some(
      (record) => record.masteryScore === null,
    );

    const recordedPairs = new Set(
      SYNTHETIC_DATASET.masteryRecords.map((r) => `${r.studentId}::${r.conceptId}`),
    );
    let hasOmittedStudentConceptPair = false;
    for (const student of SYNTHETIC_DATASET.students) {
      for (const concept of SYNTHETIC_DATASET.concepts) {
        if (!recordedPairs.has(`${student.id}::${concept.id}`)) {
          hasOmittedStudentConceptPair = true;
          break;
        }
      }
      if (hasOmittedStudentConceptPair) break;
    }

    expect(hasExplicitNullScore).toBe(true);
    expect(hasOmittedStudentConceptPair).toBe(true);
  });

  it('is a strictly acyclic prerequisite DAG and passes validateGraphDataset', () => {
    expect(hasPrerequisiteCycle(SYNTHETIC_DATASET.edges)).toBe(false);
    const result = validateGraphDataset(SYNTHETIC_DATASET);
    expect(result.valid).toBe(true);
    expect(result.issues.filter((issue) => issue.severity === 'error')).toHaveLength(0);
  });

  it('exposes synthetic datasets via SyntheticGraphDataProvider and defaultGraphDataProvider', async () => {
    expect(defaultGraphDataProvider.isSynthetic).toBe(true);
    expect(defaultGraphDataProvider.sourceLabel.length).toBeGreaterThan(0);

    const syncDataset = defaultGraphDataProvider.getDatasetSync();
    const asyncDataset = await defaultGraphDataProvider.getDataset();
    expect(syncDataset.concepts.length).toBe(SYNTHETIC_DATASET.concepts.length);
    expect(asyncDataset.edges.length).toBe(SYNTHETIC_DATASET.edges.length);

    const customProvider = new SyntheticGraphDataProvider();
    expect(customProvider.isSynthetic).toBe(true);
    expect(customProvider.getDatasetSync().students.length).toBe(
      SYNTHETIC_DATASET.students.length,
    );
  });
});

describe('validateGraphDataset error detection', () => {
  it('detects prerequisite cycles', () => {
    const dataset = cloneDataset(SYNTHETIC_DATASET);
    const prereqEdge = dataset.edges.find((e) => e.relationshipType === 'prerequisite');
    expect(prereqEdge).toBeDefined();
    if (!prereqEdge) throw new Error('Expected a prerequisite edge in SYNTHETIC_DATASET');

    dataset.edges.push({
      id: 'test-cycle-edge',
      sourceId: prereqEdge.targetId,
      targetId: prereqEdge.sourceId,
      relationshipType: 'prerequisite',
    });

    const result = validateGraphDataset(dataset);
    expect(result.valid).toBe(false);
    expect(result.issues.some((issue) => issue.code === 'PREREQUISITE_CYCLE')).toBe(true);
  });

  it('detects self-loop edges', () => {
    const dataset = cloneDataset(SYNTHETIC_DATASET);
    const concept = dataset.concepts[0];
    expect(concept).toBeDefined();
    if (!concept) throw new Error('Expected at least one concept');

    dataset.edges.push({
      id: 'test-self-loop',
      sourceId: concept.id,
      targetId: concept.id,
      relationshipType: 'prerequisite',
    });

    const result = validateGraphDataset(dataset);
    expect(result.valid).toBe(false);
    expect(result.issues.some((issue) => issue.code === 'SELF_LOOP_EDGE')).toBe(true);
  });

  it('detects duplicate edges', () => {
    const dataset = cloneDataset(SYNTHETIC_DATASET);
    const existingEdge = dataset.edges[0];
    expect(existingEdge).toBeDefined();
    if (!existingEdge) throw new Error('Expected at least one edge');

    dataset.edges.push({
      ...existingEdge,
      id: 'test-duplicate-edge',
    });

    const result = validateGraphDataset(dataset);
    expect(result.issues.some((issue) => issue.code === 'DUPLICATE_EDGE')).toBe(true);
  });

  it('detects invalid mastery scores outside [0, 100] while accepting null, 0, and 100', () => {
    const dataset = cloneDataset(SYNTHETIC_DATASET);
    const student = dataset.students[0];
    const conceptA = dataset.concepts[0];
    const conceptB = dataset.concepts[1];
    expect(student).toBeDefined();
    expect(conceptA).toBeDefined();
    expect(conceptB).toBeDefined();
    if (!student || !conceptA || !conceptB) {
      throw new Error('Expected student and concepts');
    }

    dataset.masteryRecords.push(
      {
        studentId: student.id,
        conceptId: conceptA.id,
        masteryScore: -1,
        evidenceCount: 1,
        lastUpdated: '2026-01-01',
      },
      {
        studentId: student.id,
        conceptId: conceptB.id,
        masteryScore: 101,
        evidenceCount: 1,
        lastUpdated: '2026-01-01',
      },
    );

    const invalidResult = validateGraphDataset(dataset);
    expect(invalidResult.valid).toBe(false);
    expect(invalidResult.issues.some((issue) => issue.code === 'INVALID_MASTERY_SCORE')).toBe(true);

    const boundaryDataset = cloneDataset(SYNTHETIC_DATASET);
    boundaryDataset.masteryRecords = [
      {
        studentId: student.id,
        conceptId: conceptA.id,
        masteryScore: 0,
        evidenceCount: 2,
        lastUpdated: '2026-01-01',
      },
      {
        studentId: student.id,
        conceptId: conceptB.id,
        masteryScore: 100,
        evidenceCount: 2,
        lastUpdated: '2026-01-01',
      },
    ];
    const validResult = validateGraphDataset(boundaryDataset);
    expect(validResult.issues.some((issue) => issue.code === 'INVALID_MASTERY_SCORE')).toBe(false);
  });

  it('detects missing domain, edge, student, concept, classroom references and duplicate IDs', () => {
    const dataset = cloneDataset(SYNTHETIC_DATASET);
    const firstConcept = dataset.concepts[0];
    expect(firstConcept).toBeDefined();
    if (!firstConcept) throw new Error('Expected concept');

    dataset.concepts.push(
      {
        id: 'missing-domain-concept',
        title: 'Orphan Concept',
        description: 'Missing domain test',
        domainId: 'nonexistent-domain',
      },
      {
        ...firstConcept,
      },
    );
    dataset.edges.push({
      id: 'missing-edge-refs',
      sourceId: 'nonexistent-source',
      targetId: 'nonexistent-target',
      relationshipType: 'prerequisite',
    });
    dataset.students.push({
      id: 'missing-classroom-student',
      displayName: 'Orphan Student',
      classroomId: 'nonexistent-classroom',
    });
    dataset.masteryRecords.push({
      studentId: 'nonexistent-student',
      conceptId: 'nonexistent-concept',
      masteryScore: 75,
      evidenceCount: 1,
      lastUpdated: '2026-01-01',
    });

    const result = validateGraphDataset(dataset);
    expect(result.valid).toBe(false);
    const codes = new Set(result.issues.map((i) => i.code));
    expect(codes.has('MISSING_CONCEPT_DOMAIN')).toBe(true);
    expect(codes.has('DUPLICATE_ID')).toBe(true);
    expect(codes.has('MISSING_EDGE_SOURCE')).toBe(true);
    expect(codes.has('MISSING_EDGE_TARGET')).toBe(true);
    expect(codes.has('MISSING_CLASSROOM_REF')).toBe(true);
    expect(codes.has('MISSING_STUDENT_REF')).toBe(true);
    expect(codes.has('MISSING_CONCEPT_REF')).toBe(true);
  });
});

describe('Graph traversal, mastery classification, and deterministic 3D layout', () => {
  it('separates direct and indirect prerequisites and dependents', () => {
    const edges = SYNTHETIC_DATASET.edges;
    const candidate = SYNTHETIC_DATASET.concepts.find((concept) => {
      const prereqs = getPrerequisiteTraversal(concept.id, edges);
      const deps = getDependentTraversal(concept.id, edges);
      return prereqs.direct.length > 0 && prereqs.indirect.length > 0 && deps.direct.length > 0;
    });

    expect(candidate).toBeDefined();
    if (!candidate) throw new Error('Expected a mid-graph concept with indirect prerequisites');

    const prereqs = getPrerequisiteTraversal(candidate.id, edges);
    const directSet = new Set(prereqs.direct);
    for (const indirectId of prereqs.indirect) {
      expect(directSet.has(indirectId)).toBe(false);
      expect(indirectId).not.toBe(candidate.id);
    }

    const deps = getDependentTraversal(candidate.id, edges);
    const directDepSet = new Set(deps.direct);
    for (const indirectDepId of deps.indirect) {
      expect(directDepSet.has(indirectDepId)).toBe(false);
      expect(indirectDepId).not.toBe(candidate.id);
    }
  });

  it('classifies mastery status and preserves null unknown semantics in aggregation', () => {
    expect(classifyMasteryStatus(null)).toBe('unknown');
    expect(classifyMasteryStatus(80)).toBe('mastered');
    expect(classifyMasteryStatus(79)).toBe('developing');
    expect(classifyMasteryStatus(60)).toBe('developing');
    expect(classifyMasteryStatus(59)).toBe('needs-attention');
    expect(classifyMasteryStatus(0)).toBe('needs-attention');
    expect(classifyMasteryStatus(85, { greenMin: 90, amberMin: 70 })).toBe('developing');

    const emptyConcept = computeConceptMastery('c-none', [], 's-none', ['s-none']);
    expect(emptyConcept.score).toBeNull();
    expect(emptyConcept.evidenceCount).toBe(0);

    const nullSummary = computeSummaryMetrics(
      SYNTHETIC_DATASET.concepts,
      [],
      's-none',
      ['s-none'],
      'Unassessed Student',
    );
    expect(nullSummary.overallMastery).toBeNull();
    expect(nullSummary.assessedConceptCount).toBe(0);
    expect(nullSummary.unknownDataCount).toBe(SYNTHETIC_DATASET.concepts.length);
  });

  it('computes deterministic, finite, non-overlapping 3D layout positions for all concepts', () => {
    const posA = computeLayoutPositions(
      SYNTHETIC_DATASET.concepts,
      SYNTHETIC_DATASET.edges,
      SYNTHETIC_DATASET.domains,
    );
    const posB = computeLayoutPositions(
      SYNTHETIC_DATASET.concepts,
      SYNTHETIC_DATASET.edges,
      SYNTHETIC_DATASET.domains,
    );

    expect(Object.keys(posA)).toHaveLength(SYNTHETIC_DATASET.concepts.length);
    expect(posA).toEqual(posB);

    const seenCoords = new Set<string>();
    for (const concept of SYNTHETIC_DATASET.concepts) {
      const vec = posA[concept.id];
      expect(vec).toBeDefined();
      if (!vec) throw new Error(`Missing position for ${concept.id}`);
      expect(Number.isFinite(vec.x)).toBe(true);
      expect(Number.isFinite(vec.y)).toBe(true);
      expect(Number.isFinite(vec.z)).toBe(true);
      const key = `${vec.x.toFixed(2)}:${vec.y.toFixed(2)}:${vec.z.toFixed(2)}`;
      expect(seenCoords.has(key)).toBe(false);
      seenCoords.add(key);
    }
  });
});
