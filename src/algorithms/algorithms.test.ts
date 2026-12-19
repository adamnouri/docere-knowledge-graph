import { describe, expect, it } from 'vitest';
import {
  SYNTHETIC_DATASET,
  SyntheticGraphDataProvider,
  defaultGraphDataProvider,
} from '../data';
import type { GraphDataset } from '../types/graph';
import {
  classifyMasteryStatus,
  computeConceptMastery,
  computeInterventions,
  computeLayoutPositions,
  computeSummaryMetrics,
  getDependentTraversal,
  getPrerequisiteTraversal,
  validateGraphDataset,
} from './index';

function cloneDataset(dataset: GraphDataset = SYNTHETIC_DATASET): GraphDataset {
  return structuredClone(dataset);
}

describe('Synthetic dataset and provider', () => {
  it('provides >=16 CS concepts, >=22 prerequisite edges, 5 distinct domains, 2 classrooms, and >=6 students', () => {
    expect(SYNTHETIC_DATASET.concepts.length).toBeGreaterThanOrEqual(16);

    const prereqEdges = SYNTHETIC_DATASET.edges.filter(
      (edge) => edge.relationshipType === 'prerequisite',
    );
    expect(prereqEdges.length).toBeGreaterThanOrEqual(22);

    expect(SYNTHETIC_DATASET.domains).toHaveLength(5);
    const domainColors = new Set(SYNTHETIC_DATASET.domains.map((d) => d.color));
    expect(domainColors.size).toBe(5);

    expect(SYNTHETIC_DATASET.classrooms).toHaveLength(2);
    expect(SYNTHETIC_DATASET.students.length).toBeGreaterThanOrEqual(6);

    for (const classroom of SYNTHETIC_DATASET.classrooms) {
      const studentsInRoom = SYNTHETIC_DATASET.students.filter(
        (s) => s.classroomId === classroom.id,
      );
      expect(studentsInRoom.length).toBeGreaterThanOrEqual(3);
    }

    const requiredTitles = [
      'Syntax',
      'Variables',
      'Data Types',
      'Operators',
      'Conditionals',
      'Loops',
      'Functions',
      'Scope',
      'Arrays',
      'Parameters',
      'Stack Frames',
      'Recursion',
      'Searching',
      'Sorting',
      'Tree Traversal',
      'Complexity Analysis',
    ];
    const titles = new Set(SYNTHETIC_DATASET.concepts.map((c) => c.title));
    for (const title of requiredTitles) {
      expect(titles.has(title)).toBe(true);
    }

    expect(
      SYNTHETIC_DATASET.masteryRecords.some((r) => r.masteryScore === null),
    ).toBe(true);
    expect(SYNTHETIC_DATASET.learningMemories.length).toBeGreaterThanOrEqual(10);
  });

  it('passes graph dataset validation cleanly with zero issues', () => {
    const result = validateGraphDataset(SYNTHETIC_DATASET);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('exposes dataset synchronously and asynchronously via SyntheticGraphDataProvider', async () => {
    expect(defaultGraphDataProvider).toBeInstanceOf(SyntheticGraphDataProvider);
    expect(defaultGraphDataProvider.isSynthetic).toBe(true);
    expect(defaultGraphDataProvider.getDatasetSync()).toBe(SYNTHETIC_DATASET);
    await expect(defaultGraphDataProvider.getDataset()).resolves.toBe(
      SYNTHETIC_DATASET,
    );
  });
});

describe('validateGraphDataset', () => {
  it('detects duplicate IDs and missing domain/classroom references', () => {
    const dataset = cloneDataset();
    dataset.concepts.push({ ...dataset.concepts[0]! });
    dataset.concepts[1]!.domainId = 'missing-domain';
    dataset.students[0]!.classroomId = 'missing-classroom';

    const result = validateGraphDataset(dataset);
    const codes = new Set(result.issues.map((i) => i.code));

    expect(result.valid).toBe(false);
    expect(codes.has('DUPLICATE_ID')).toBe(true);
    expect(codes.has('MISSING_CONCEPT_DOMAIN')).toBe(true);
    expect(codes.has('MISSING_CLASSROOM_REF')).toBe(true);
  });

  it('detects missing edge endpoints, self-loops, duplicate edges, and prerequisite cycles', () => {
    const dataset = cloneDataset();
    dataset.edges.push(
      {
        id: 'edge-missing-source',
        sourceId: 'nope-source',
        targetId: 'syntax',
        relationshipType: 'prerequisite',
      },
      {
        id: 'edge-missing-target',
        sourceId: 'syntax',
        targetId: 'nope-target',
        relationshipType: 'prerequisite',
      },
      {
        id: 'edge-self-loop',
        sourceId: 'syntax',
        targetId: 'syntax',
        relationshipType: 'prerequisite',
      },
      {
        id: 'edge-duplicate',
        sourceId: 'syntax',
        targetId: 'variables',
        relationshipType: 'prerequisite',
      },
      {
        id: 'edge-cycle-back',
        sourceId: 'recursion',
        targetId: 'syntax',
        relationshipType: 'prerequisite',
      },
    );

    const result = validateGraphDataset(dataset);
    const codes = new Set(result.issues.map((i) => i.code));

    expect(result.valid).toBe(false);
    expect(codes.has('MISSING_EDGE_SOURCE')).toBe(true);
    expect(codes.has('MISSING_EDGE_TARGET')).toBe(true);
    expect(codes.has('SELF_LOOP_EDGE')).toBe(true);
    expect(codes.has('DUPLICATE_EDGE')).toBe(true);
    expect(codes.has('PREREQUISITE_CYCLE')).toBe(true);
  });

  it('detects invalid mastery scores and missing student/concept refs', () => {
    const dataset = cloneDataset();
    dataset.masteryRecords.push(
      {
        studentId: 'student-maya',
        conceptId: 'complexity-analysis',
        masteryScore: 105,
        evidenceCount: 1,
        lastUpdated: '2026-10-14T15:30:00Z',
      },
      {
        studentId: 'unknown-student',
        conceptId: 'syntax',
        masteryScore: -5,
        evidenceCount: 1,
        lastUpdated: '2026-10-14T15:30:00Z',
      },
    );
    dataset.learningMemories.push({
      id: 'mem-bad',
      studentId: 'student-maya',
      conceptId: 'missing-concept',
      content: 'Bad reference',
      memoryType: 'observation',
      createdAt: '2026-10-14T15:30:00Z',
    });

    const result = validateGraphDataset(dataset);
    const codes = new Set(result.issues.map((i) => i.code));

    expect(result.valid).toBe(false);
    expect(codes.has('INVALID_MASTERY_SCORE')).toBe(true);
    expect(codes.has('MISSING_STUDENT_REF')).toBe(true);
    expect(codes.has('MISSING_CONCEPT_REF')).toBe(true);
  });
});

describe('getPrerequisiteTraversal and getDependentTraversal', () => {
  it('separates direct and indirect prerequisites accurately', () => {
    const traversal = getPrerequisiteTraversal('recursion', SYNTHETIC_DATASET.edges);
    expect(new Set(traversal.direct)).toEqual(
      new Set(['conditionals', 'stack-frames']),
    );
    expect(traversal.indirect).toContain('syntax');
    expect(traversal.indirect).toContain('functions');
    expect(traversal.indirect).toContain('scope');
    expect(traversal.indirect).not.toContain('conditionals');
    expect(traversal.indirect).not.toContain('stack-frames');
    expect(traversal.indirect).not.toContain('recursion');
  });

  it('separates direct and indirect dependents accurately', () => {
    const traversal = getDependentTraversal('stack-frames', SYNTHETIC_DATASET.edges);
    expect(traversal.direct).toEqual(['recursion']);
    expect(new Set(traversal.indirect)).toEqual(
      new Set(['sorting', 'tree-traversal', 'complexity-analysis']),
    );
  });

  it('ignores reinforces edges and handles cyclic edge lists without infinite loops', () => {
    const edges = [
      { id: 'e1', sourceId: 'a', targetId: 'b', relationshipType: 'prerequisite' as const },
      { id: 'e2', sourceId: 'b', targetId: 'a', relationshipType: 'prerequisite' as const },
      { id: 'e3', sourceId: 'c', targetId: 'a', relationshipType: 'reinforces' as const },
    ];
    const prereqs = getPrerequisiteTraversal('a', edges);
    expect(prereqs.direct).toEqual(['b']);
    expect(prereqs.indirect).toEqual([]);
  });
});

describe('Mastery classification and aggregation', () => {
  it('classifies mastery status and preserves null as unknown', () => {
    expect(classifyMasteryStatus(null)).toBe('unknown');
    expect(classifyMasteryStatus(Number.NaN)).toBe('unknown');
    expect(classifyMasteryStatus(80)).toBe('mastered');
    expect(classifyMasteryStatus(79.9)).toBe('developing');
    expect(classifyMasteryStatus(60)).toBe('developing');
    expect(classifyMasteryStatus(59.9)).toBe('needs-attention');
    expect(classifyMasteryStatus(0)).toBe('needs-attention');

    const strictThresholds = { greenMin: 90, amberMin: 70 };
    expect(classifyMasteryStatus(85, strictThresholds)).toBe('developing');
    expect(classifyMasteryStatus(65, strictThresholds)).toBe('needs-attention');
  });

  it('computes concept mastery without coercing missing or null records to zero', () => {
    const cs101StudentIds = SYNTHETIC_DATASET.students
      .filter((s) => s.classroomId === 'cs101')
      .map((s) => s.id);

    // Priya has null for data-types and omitted records for arrays/trees
    const priyaDataTypes = computeConceptMastery(
      'data-types',
      SYNTHETIC_DATASET.masteryRecords,
      'student-priya',
      cs101StudentIds,
    );
    expect(priyaDataTypes.score).toBeNull();
    expect(priyaDataTypes.evidenceCount).toBe(1);

    const priyaArrays = computeConceptMastery(
      'arrays',
      SYNTHETIC_DATASET.masteryRecords,
      'student-priya',
      cs101StudentIds,
    );
    expect(priyaArrays).toEqual({ score: null, evidenceCount: 0 });

    // Classroom average for trees in CS101: Maya=null, Liam=omitted, Priya=omitted, Noah=null -> null
    const cs101Trees = computeConceptMastery(
      'trees',
      SYNTHETIC_DATASET.masteryRecords,
      null,
      cs101StudentIds,
    );
    expect(cs101Trees.score).toBeNull();

    // Classroom average for data-types in CS101 averages only Maya (92), Liam (83), Noah (84), skipping Priya (null)
    const cs101DataTypes = computeConceptMastery(
      'data-types',
      SYNTHETIC_DATASET.masteryRecords,
      null,
      cs101StudentIds,
    );
    expect(cs101DataTypes.score).toBeCloseTo((92 + 83 + 84) / 3, 4);
  });

  it('computes summary metrics accurately across student and classroom scopes', () => {
    const cs101Ids = SYNTHETIC_DATASET.students
      .filter((s) => s.classroomId === 'cs101')
      .map((s) => s.id);

    const priyaSummary = computeSummaryMetrics(
      SYNTHETIC_DATASET.concepts,
      SYNTHETIC_DATASET.masteryRecords,
      'student-priya',
      cs101Ids,
      'Priya Patel',
    );
    // Priya has 3 numeric scores (syntax 84, variables 79, conditionals 66) and 15 unknown
    expect(priyaSummary.assessedConceptCount).toBe(3);
    expect(priyaSummary.unknownDataCount).toBe(15);
    expect(priyaSummary.conceptsRequiringAttention).toBe(0);
    expect(priyaSummary.overallMastery).toBeCloseTo((84 + 79 + 66) / 3, 4);
    expect(priyaSummary.scopeLabel).toBe('Priya Patel');

    const emptySummary = computeSummaryMetrics(
      SYNTHETIC_DATASET.concepts,
      [],
      'student-priya',
      cs101Ids,
      'Empty Scope',
    );
    expect(emptySummary.overallMastery).toBeNull();
    expect(emptySummary.assessedConceptCount).toBe(0);
    expect(emptySummary.unknownDataCount).toBe(SYNTHETIC_DATASET.concepts.length);
  });
});

describe('computeInterventions', () => {
  it('ranks Stack Frames as top prerequisite bottleneck for Marcus on Recursion with hypothesis framing', () => {
    const interventions = computeInterventions(
      SYNTHETIC_DATASET,
      'cs201',
      'student-marcus',
    );

    const recursionIntervention = interventions.find(
      (item) => item.conceptId === 'recursion',
    );
    expect(recursionIntervention).toBeDefined();
    expect(recursionIntervention!.affectedStudentIds).toEqual(['student-marcus']);
    expect(recursionIntervention!.rankedPrerequisites[0]?.conceptId).toBe(
      'stack-frames',
    );
    expect(recursionIntervention!.suggestedAction).toContain('Stack Frames');
    expect(recursionIntervention!.suggestedAction).toContain('Recursion');
    expect(recursionIntervention!.hypothesisNote.toLowerCase()).toContain(
      'hypothesis',
    );
    expect(recursionIntervention!.supportingEvidenceIds).toContain('mem-01');
    expect(recursionIntervention!.supportingEvidenceIds).toContain('mem-02');
  });

  it('does not flag missing/unknown concepts as interventions and finds none for high achievers', () => {
    const priyaInterventions = computeInterventions(
      SYNTHETIC_DATASET,
      'cs101',
      'student-priya',
    );
    expect(priyaInterventions).toEqual([]);

    const elenaInterventions = computeInterventions(
      SYNTHETIC_DATASET,
      'cs201',
      'student-elena',
    );
    expect(elenaInterventions).toEqual([]);
  });

  it('computes classroom-wide interventions and collects affected students', () => {
    const cs201Interventions = computeInterventions(
      SYNTHETIC_DATASET,
      'cs201',
      null,
    );
    const recursionIntervention = cs201Interventions.find(
      (item) => item.conceptId === 'recursion',
    );
    expect(recursionIntervention).toBeDefined();
    expect(recursionIntervention!.affectedStudentIds).toEqual(
      expect.arrayContaining(['student-marcus', 'student-sofia', 'student-devon']),
    );
    expect(recursionIntervention!.affectedStudentIds).not.toContain(
      'student-elena',
    );
  });
});

describe('computeLayoutPositions', () => {
  it('computes deterministic, well-separated 3D coordinates respecting topological left-to-right order', () => {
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

    expect(posA).toEqual(posB);
    expect(Object.keys(posA)).toHaveLength(SYNTHETIC_DATASET.concepts.length);

    for (const edge of SYNTHETIC_DATASET.edges) {
      if (edge.relationshipType !== 'prerequisite') continue;
      const sourcePos = posA[edge.sourceId]!;
      const targetPos = posA[edge.targetId]!;
      expect(sourcePos.x).toBeLessThan(targetPos.x);
    }

    const coords = Object.values(posA);
    for (let i = 0; i < coords.length; i++) {
      for (let j = i + 1; j < coords.length; j++) {
        const a = coords[i]!;
        const b = coords[j]!;
        const dist = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        expect(dist).toBeGreaterThanOrEqual(2.0);
      }
    }
  });

  it('handles empty inputs gracefully', () => {
    expect(computeLayoutPositions([], [], [])).toEqual({});
  });
});
