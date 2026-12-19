import type {
  GraphDataset,
  GraphValidationIssue,
  GraphValidationResult,
} from '../types/graph';

function collectDuplicateIds<T extends { id: string }>(
  items: T[],
  label: string,
  issues: GraphValidationIssue[],
): Set<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const item of items) {
    if (seen.has(item.id)) {
      duplicates.add(item.id);
    } else {
      seen.add(item.id);
    }
  }

  for (const duplicateId of duplicates) {
    issues.push({
      code: 'DUPLICATE_ID',
      severity: 'error',
      message: `Duplicate ${label} id "${duplicateId}".`,
      entityIds: [duplicateId],
    });
  }

  return seen;
}

function detectPrerequisiteCycle(
  conceptIds: Set<string>,
  edges: GraphDataset['edges'],
): string[] {
  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const id of conceptIds) {
    adjacency.set(id, []);
    inDegree.set(id, 0);
  }

  for (const edge of edges) {
    if (edge.relationshipType !== 'prerequisite') continue;
    if (edge.sourceId === edge.targetId) continue;
    if (!conceptIds.has(edge.sourceId) || !conceptIds.has(edge.targetId)) continue;

    adjacency.get(edge.sourceId)?.push(edge.targetId);
    inDegree.set(edge.targetId, (inDegree.get(edge.targetId) ?? 0) + 1);
  }

  // Kahn's topological sort: any remaining node with inDegree > 0 participates in or depends on a cycle.
  const queue: string[] = [];
  for (const [id, degree] of inDegree.entries()) {
    if (degree === 0) {
      queue.push(id);
    }
  }

  let visitedCount = 0;
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    if (current === undefined) continue;
    visitedCount++;

    for (const neighbor of adjacency.get(current) ?? []) {
      const nextDegree = (inDegree.get(neighbor) ?? 0) - 1;
      inDegree.set(neighbor, nextDegree);
      if (nextDegree === 0) {
        queue.push(neighbor);
      }
    }
  }

  if (visitedCount === conceptIds.size) {
    return [];
  }

  // Extract nodes that actually belong to strongly connected cycle components via DFS.
  const remaining = new Set<string>();
  for (const [id, degree] of inDegree.entries()) {
    if (degree > 0) {
      remaining.add(id);
    }
  }

  const state = new Map<string, 'unvisited' | 'visiting' | 'visited'>();
  const stack: string[] = [];
  const cycleNodes = new Set<string>();

  const dfs = (nodeId: string): void => {
    state.set(nodeId, 'visiting');
    stack.push(nodeId);

    for (const neighbor of adjacency.get(nodeId) ?? []) {
      if (!remaining.has(neighbor)) continue;
      const neighborState = state.get(neighbor) ?? 'unvisited';
      if (neighborState === 'unvisited') {
        dfs(neighbor);
      } else if (neighborState === 'visiting') {
        const cycleStart = stack.lastIndexOf(neighbor);
        if (cycleStart !== -1) {
          for (let i = cycleStart; i < stack.length; i++) {
            const cycleNode = stack[i];
            if (cycleNode !== undefined) {
              cycleNodes.add(cycleNode);
            }
          }
        }
      }
    }

    stack.pop();
    state.set(nodeId, 'visited');
  };

  for (const nodeId of remaining) {
    if ((state.get(nodeId) ?? 'unvisited') === 'unvisited') {
      dfs(nodeId);
    }
  }

  return Array.from(cycleNodes);
}

/**
 * Validates structural, referential, score, and DAG acyclicity invariants of a GraphDataset.
 */
export function validateGraphDataset(dataset: GraphDataset): GraphValidationResult {
  const issues: GraphValidationIssue[] = [];

  const classroomIds = collectDuplicateIds(dataset.classrooms, 'classroom', issues);
  const domainIds = collectDuplicateIds(dataset.domains, 'domain', issues);
  const conceptIds = collectDuplicateIds(dataset.concepts, 'concept', issues);
  collectDuplicateIds(dataset.edges, 'edge', issues);
  const studentIds = collectDuplicateIds(dataset.students, 'student', issues);
  collectDuplicateIds(dataset.learningMemories, 'learning memory', issues);

  for (const concept of dataset.concepts) {
    if (!domainIds.has(concept.domainId)) {
      issues.push({
        code: 'MISSING_CONCEPT_DOMAIN',
        severity: 'error',
        message: `Concept "${concept.id}" references missing domain "${concept.domainId}".`,
        entityIds: [concept.id, concept.domainId],
      });
    }
  }

  for (const student of dataset.students) {
    if (!classroomIds.has(student.classroomId)) {
      issues.push({
        code: 'MISSING_CLASSROOM_REF',
        severity: 'error',
        message: `Student "${student.id}" references missing classroom "${student.classroomId}".`,
        entityIds: [student.id, student.classroomId],
      });
    }
  }

  const seenEdgeKeys = new Map<string, string>();
  for (const edge of dataset.edges) {
    const hasSource = conceptIds.has(edge.sourceId);
    const hasTarget = conceptIds.has(edge.targetId);

    if (!hasSource) {
      issues.push({
        code: 'MISSING_EDGE_SOURCE',
        severity: 'error',
        message: `Edge "${edge.id}" references missing source concept "${edge.sourceId}".`,
        entityIds: [edge.id, edge.sourceId],
      });
    }

    if (!hasTarget) {
      issues.push({
        code: 'MISSING_EDGE_TARGET',
        severity: 'error',
        message: `Edge "${edge.id}" references missing target concept "${edge.targetId}".`,
        entityIds: [edge.id, edge.targetId],
      });
    }

    if (edge.sourceId === edge.targetId) {
      issues.push({
        code: 'SELF_LOOP_EDGE',
        severity: 'error',
        message: `Edge "${edge.id}" forms a self-loop on concept "${edge.sourceId}".`,
        entityIds: [edge.id, edge.sourceId],
      });
    }

    const edgeKey = `${edge.sourceId}->${edge.targetId}:${edge.relationshipType}`;
    const existingEdgeId = seenEdgeKeys.get(edgeKey);
    if (existingEdgeId !== undefined) {
      issues.push({
        code: 'DUPLICATE_EDGE',
        severity: 'error',
        message: `Edge "${edge.id}" duplicates "${existingEdgeId}" (${edgeKey}).`,
        entityIds: [edge.id, existingEdgeId],
      });
    } else {
      seenEdgeKeys.set(edgeKey, edge.id);
    }
  }

  const cycleNodes = detectPrerequisiteCycle(conceptIds, dataset.edges);
  if (cycleNodes.length > 0) {
    issues.push({
      code: 'PREREQUISITE_CYCLE',
      severity: 'error',
      message: `Prerequisite cycle detected involving concepts: ${cycleNodes.join(', ')}.`,
      entityIds: cycleNodes,
    });
  }

  const seenMasteryKeys = new Set<string>();
  for (const record of dataset.masteryRecords) {
    if (!studentIds.has(record.studentId)) {
      issues.push({
        code: 'MISSING_STUDENT_REF',
        severity: 'error',
        message: `MasteryRecord references missing student "${record.studentId}".`,
        entityIds: [record.studentId, record.conceptId],
      });
    }

    if (!conceptIds.has(record.conceptId)) {
      issues.push({
        code: 'MISSING_CONCEPT_REF',
        severity: 'error',
        message: `MasteryRecord references missing concept "${record.conceptId}".`,
        entityIds: [record.studentId, record.conceptId],
      });
    }

    const recordKey = `${record.studentId}::${record.conceptId}`;
    if (seenMasteryKeys.has(recordKey)) {
      issues.push({
        code: 'DUPLICATE_ID',
        severity: 'error',
        message: `Duplicate MasteryRecord for student "${record.studentId}" and concept "${record.conceptId}".`,
        entityIds: [record.studentId, record.conceptId],
      });
    } else {
      seenMasteryKeys.add(recordKey);
    }

    if (
      record.masteryScore !== null &&
      (!Number.isFinite(record.masteryScore) ||
        record.masteryScore < 0 ||
        record.masteryScore > 100)
    ) {
      issues.push({
        code: 'INVALID_MASTERY_SCORE',
        severity: 'error',
        message: `MasteryRecord for (${record.studentId}, ${record.conceptId}) has invalid score ${String(record.masteryScore)}.`,
        entityIds: [record.studentId, record.conceptId],
      });
    }
  }

  for (const memory of dataset.learningMemories) {
    if (!studentIds.has(memory.studentId)) {
      issues.push({
        code: 'MISSING_STUDENT_REF',
        severity: 'error',
        message: `LearningMemory "${memory.id}" references missing student "${memory.studentId}".`,
        entityIds: [memory.id, memory.studentId],
      });
    }

    if (!conceptIds.has(memory.conceptId)) {
      issues.push({
        code: 'MISSING_CONCEPT_REF',
        severity: 'error',
        message: `LearningMemory "${memory.id}" references missing concept "${memory.conceptId}".`,
        entityIds: [memory.id, memory.conceptId],
      });
    }
  }

  return {
    valid: issues.every((issue) => issue.severity !== 'error'),
    issues,
  };
}
